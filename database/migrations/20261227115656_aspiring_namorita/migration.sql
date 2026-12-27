CREATE TABLE "registration_email_verifications" (
	"uuid" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" varchar(255) NOT NULL,
	"code" text NOT NULL,
	"token_start" char(16),
	"token" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created" timestamp DEFAULT now() NOT NULL,
	"verified_at" timestamp
);

CREATE UNIQUE INDEX "registration_email_verifications_email_idx" ON "registration_email_verifications" (lower("email"));
CREATE INDEX "registration_email_verifications_created_idx" ON "registration_email_verifications" ("created");
CREATE INDEX "registration_email_verifications_token_start_idx" ON "registration_email_verifications" ("token_start");