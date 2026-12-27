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
    pub async fn create(
        database: &crate::database::Database,
        email: &str,
    ) -> Result<Option<compact_str::CompactString>, DatabaseError> {
        let mut transaction = database.write().begin().await?;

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

        sqlx::query(
            r#"
            INSERT INTO registration_email_verifications (email, code, created)
            VALUES ($1, crypt($2, gen_salt('bf', 12)), NOW())
            "#,
        )
        .bind(email)
        .bind(code.as_str())
        .execute(&mut *transaction)
        .await?;

        transaction.commit().await?;
        Ok(Some(code))
    }

    /// Verifies a code and returns a new registration token. Wrong guesses consume an attempt;
    /// a successful code is replaced by the hashed registration token so it cannot be reused.
    pub async fn verify_code(
        database: &crate::database::Database,
        email: &str,
        code: &str,
    ) -> Result<Option<String>, DatabaseError> {
        let mut transaction = database.write().begin().await?;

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

    /// Returns the pending row UUID for a valid registration token. The row is deleted only
    /// after the user has been created, so a failed registration can be retried with the same
    /// token. The unique user email index prevents concurrent registrations for one address.
    pub async fn registration_uuid(
        database: &crate::database::Database,
        email: &str,
        token: &str,
    ) -> Result<Option<uuid::Uuid>, DatabaseError> {
        let Some(token_start) = token.get(0..16) else {
            return Ok(None);
        };

        let row = sqlx::query(
            r#"
            SELECT registration_email_verifications.uuid
            FROM registration_email_verifications
            WHERE lower(registration_email_verifications.email) = lower($1)
            AND registration_email_verifications.token_start = $2
            AND registration_email_verifications.verified_at > NOW() - make_interval(mins => $4)
            AND registration_email_verifications.token = crypt($3, registration_email_verifications.token)
            LIMIT 1
            "#,
        )
        .bind(email)
        .bind(token_start)
        .bind(token)
        .bind(REGISTRATION_TOKEN_VALIDITY_MINUTES)
        .fetch_optional(database.write())
        .await?;

        Ok(row.map(|row| row.try_get("uuid")).transpose()?)
    }

    pub async fn delete_by_uuid(
        database: &crate::database::Database,
        uuid: uuid::Uuid,
    ) -> Result<(), DatabaseError> {
        sqlx::query(
            r#"
            DELETE FROM registration_email_verifications
            WHERE registration_email_verifications.uuid = $1
            "#,
        )
        .bind(uuid)
        .execute(database.write())
        .await?;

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
