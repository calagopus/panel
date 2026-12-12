CREATE TABLE "admin_api_keys" (
	"uuid" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"creator_uuid" uuid,
	"name" varchar(124) NOT NULL,
	"key_start" char(16) NOT NULL,
	"key" text NOT NULL,
	"allowed_ips" inet[] DEFAULT '{}'::inet[] NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"admin_permissions" varchar(64)[] NOT NULL,
	"server_permissions" varchar(64)[] NOT NULL,
	"unrestricted_admin" boolean DEFAULT false NOT NULL,
	"last_used" timestamp,
	"expires" timestamp,
	"deleted" timestamp,
	"created" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "admin_activities" ADD COLUMN "admin_api_key_uuid" uuid;
ALTER TABLE "user_api_keys" ADD COLUMN "deleted" timestamp;
DROP INDEX "user_api_keys_user_uuid_name_idx";
CREATE UNIQUE INDEX "user_api_keys_user_uuid_name_idx" ON "user_api_keys" ("user_uuid","name") WHERE "deleted" IS NULL;
DROP INDEX "user_api_keys_user_uuid_key_start_idx";
CREATE UNIQUE INDEX "user_api_keys_user_uuid_key_start_idx" ON "user_api_keys" ("user_uuid","key_start") WHERE "deleted" IS NULL;
CREATE INDEX "admin_activities_admin_api_key_uuid_created_idx" ON "admin_activities" ("admin_api_key_uuid","created");
CREATE UNIQUE INDEX "admin_api_keys_name_idx" ON "admin_api_keys" ("name") WHERE "deleted" IS NULL;
CREATE UNIQUE INDEX "admin_api_keys_key_idx" ON "admin_api_keys" ("key");
CREATE INDEX "admin_api_keys_expires_idx" ON "admin_api_keys" ("expires");
ALTER TABLE "admin_activities" ADD CONSTRAINT "admin_activities_admin_api_key_uuid_admin_api_keys_uuid_fkey" FOREIGN KEY ("admin_api_key_uuid") REFERENCES "admin_api_keys"("uuid") ON DELETE SET NULL;
ALTER TABLE "admin_api_keys" ADD CONSTRAINT "admin_api_keys_creator_uuid_users_uuid_fkey" FOREIGN KEY ("creator_uuid") REFERENCES "users"("uuid") ON DELETE SET NULL;
ALTER TABLE "admin_activities" ADD CONSTRAINT "admin_activities_api_key_check" CHECK ("api_key_uuid" IS NULL OR "admin_api_key_uuid" IS NULL);