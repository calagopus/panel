ALTER TABLE "oauth_providers" ADD COLUMN "email_verified_path" varchar(255);
ALTER TABLE "oauth_providers" ADD COLUMN "registration_require_verified_email" boolean DEFAULT false NOT NULL;