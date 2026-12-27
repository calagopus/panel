use crate::database::DatabaseError;
use rand::{RngExt, distr::SampleString};
use sqlx::Row;

pub const CODE_VALIDITY_MINUTES: i32 = 10;
pub const REGISTRATION_TOKEN_VALIDITY_MINUTES: i32 = 15;
pub const RESEND_COOLDOWN_SECONDS: f64 = 60.0;
pub const MAX_ATTEMPTS: i32 = 5;

/// A pending email verification for a registration that has not created a user yet.
///
/// Both the six-digit code and the registration token are stored only as bcrypt hashes. The
/// plaintext registration token is returned once, after the email code has been verified.
pub struct RegistrationEmailVerification;

impl RegistrationEmailVerification {
    /// Creates a new code, or returns `None` when the address was contacted during the resend
    /// cooldown. The email is matched case-insensitively just like user email addresses.
    /// The advisory lock makes the check and insert atomic across concurrent requests.
    pub async fn create(
        database: &crate::database::Database,
        email: &str,
    ) -> Result<Option<(uuid::Uuid, compact_str::CompactString)>, DatabaseError> {
        let mut transaction = database.write().begin().await?;

        sqlx::query("SELECT pg_advisory_xact_lock(hashtext(lower($1)), 0)")
            .bind(email)
            .execute(&mut *transaction)
            .await?;

        let existing = sqlx::query(
            r#"
            SELECT COUNT(*)
            FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            AND registration_email_verifications.created > NOW() - make_interval(secs => $2)
            "#,
        )
        .bind(email)
        .bind(RESEND_COOLDOWN_SECONDS)
        .fetch_one(&mut *transaction)
        .await?;

        if existing.get::<i64, _>(0) > 0 {
            transaction.rollback().await?;
            return Ok(None);
        }

        sqlx::query(
            r#"
            DELETE FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            "#,
        )
        .bind(email)
        .execute(&mut *transaction)
        .await?;

        let code = compact_str::format_compact!("{:06}", rand::rng().random_range(0..1_000_000));

        let row = match sqlx::query(
            r#"
            INSERT INTO registration_email_verifications (email, code, created)
            VALUES ($1, crypt($2, gen_salt('bf', 12)), NOW())
            RETURNING uuid
            "#,
        )
        .bind(email)
        .bind(code.as_str())
        .fetch_one(&mut *transaction)
        .await
        {
            Ok(row) => row,
            Err(error) => {
                let error = DatabaseError::from(error);
                if error.is_unique_violation() {
                    // Also remain safe during a rolling deployment with an older writer.
                    transaction.rollback().await?;
                    return Ok(None);
                }
                return Err(error);
            }
        };
        let uuid = row.try_get("uuid")?;

        transaction.commit().await?;
        Ok(Some((uuid, code)))
    }

    /// Verifies a code and returns a new registration token. Wrong guesses consume an attempt;
    /// a successful code is replaced by the hashed registration token so it cannot be reused.
    pub async fn verify_code(
        database: &crate::database::Database,
        email: &str,
        code: &str,
    ) -> Result<Option<String>, DatabaseError> {
        let mut transaction = database.write().begin().await?;

        // Serialize with code creation so a resend cannot replace a row while it is verified.
        sqlx::query("SELECT pg_advisory_xact_lock(hashtext(lower($1)), 0)")
            .bind(email)
            .execute(&mut *transaction)
            .await?;

        let row = sqlx::query(
            r#"
            SELECT
                registration_email_verifications.uuid,
                registration_email_verifications.attempts,
                registration_email_verifications.code = crypt($2, registration_email_verifications.code) AS matched
            FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            AND registration_email_verifications.created > NOW() - make_interval(mins => $3)
            AND registration_email_verifications.verified_at IS NULL
            LIMIT 1
            FOR UPDATE
            "#,
        )
        .bind(email)
        .bind(code)
        .bind(CODE_VALIDITY_MINUTES)
        .fetch_optional(&mut *transaction)
        .await?;

        let Some(row) = row else {
            transaction.rollback().await?;
            return Ok(None);
        };

        let uuid: uuid::Uuid = row.try_get("uuid")?;
        let attempts: i32 = row.try_get("attempts")?;
        let matched = row.try_get::<Option<bool>, _>("matched")?.unwrap_or(false);

        if !matched {
            if attempts + 1 >= MAX_ATTEMPTS {
                sqlx::query(
                    r#"
                    DELETE FROM registration_email_verifications
                    WHERE registration_email_verifications.uuid = $1
                    "#,
                )
                .bind(uuid)
                .execute(&mut *transaction)
                .await?;
            } else {
                sqlx::query(
                    r#"
                    UPDATE registration_email_verifications
                    SET attempts = attempts + 1
                    WHERE registration_email_verifications.uuid = $1
                    "#,
                )
                .bind(uuid)
                .execute(&mut *transaction)
                .await?;
            }

            transaction.commit().await?;
            return Ok(None);
        }

        let token = rand::distr::Alphanumeric.sample_string(&mut rand::rng(), 96);
        let token_start = &token[0..16];

        sqlx::query(
            r#"
            UPDATE registration_email_verifications
            SET
                token_start = $2,
                token = crypt($3, gen_salt('bf', 12)),
                attempts = 0,
                verified_at = NOW()
            WHERE registration_email_verifications.uuid = $1
            "#,
        )
        .bind(uuid)
        .bind(token_start)
        .bind(&token)
        .execute(&mut *transaction)
        .await?;

        transaction.commit().await?;
        Ok(Some(token))
    }

    /// Returns the pending row UUID for a valid registration token. The caller can keep the
    /// returned row locked in its transaction while creating the user and consuming the token.
    pub async fn registration_uuid_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        email: &str,
        token: &str,
    ) -> Result<Option<uuid::Uuid>, DatabaseError> {
        let Some(token_start) = token.get(0..16) else {
            return Ok(None);
        };

        sqlx::query("SELECT pg_advisory_xact_lock(hashtext(lower($1)), 0)")
            .bind(email)
            .execute(&mut **transaction)
            .await?;

        let row = sqlx::query(
            r#"
            SELECT registration_email_verifications.uuid
            FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            AND registration_email_verifications.token_start = $2
            AND registration_email_verifications.verified_at > NOW() - make_interval(mins => $4)
            AND registration_email_verifications.token = crypt($3, registration_email_verifications.token)
            LIMIT 1
            FOR UPDATE
            "#,
        )
        .bind(email)
        .bind(token_start)
        .bind(token)
        .bind(REGISTRATION_TOKEN_VALIDITY_MINUTES)
        .fetch_optional(&mut **transaction)
        .await?;

        Ok(row.map(|row| row.try_get("uuid")).transpose()?)
    }

    pub async fn registration_uuid(
        database: &crate::database::Database,
        email: &str,
        token: &str,
    ) -> Result<Option<uuid::Uuid>, DatabaseError> {
        let mut transaction = database.write().begin().await?;
        let uuid = Self::registration_uuid_with_transaction(&mut transaction, email, token).await?;
        transaction.commit().await?;

        Ok(uuid)
    }

    pub async fn delete_by_uuid_with_transaction(
        transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        uuid: uuid::Uuid,
    ) -> Result<(), DatabaseError> {
        sqlx::query(
            r#"
            DELETE FROM registration_email_verifications
            WHERE registration_email_verifications.uuid = $1
            "#,
        )
        .bind(uuid)
        .execute(&mut **transaction)
        .await?;

        Ok(())
    }

    pub async fn delete_by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<(), DatabaseError> {
        let mut transaction = database.write().begin().await?;
        Self::delete_by_uuid_with_transaction(&mut transaction, uuid).await?;
        transaction.commit().await?;

        Ok(())
    }

    pub async fn delete_by_email(
        database: &crate::database::Database,
        email: &str,
    ) -> Result<(), DatabaseError> {
        sqlx::query(
            r#"
            DELETE FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            "#,
        )
        .bind(email)
        .execute(database.write())
        .await?;

        Ok(())
    }

    pub async fn delete_expired(database: &crate::database::Database) -> Result<u64, sqlx::Error> {
        Ok(sqlx::query(
            r#"
            DELETE FROM registration_email_verifications
            WHERE registration_email_verifications.created < NOW() - INTERVAL '24 hours'
            OR registration_email_verifications.verified_at < NOW() - INTERVAL '1 hour'
            "#,
        )
        .execute(database.write())
        .await?
        .rows_affected())
    }
}
