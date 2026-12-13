CREATE TYPE "user_session_reauthentication_level" AS ENUM('ANY', 'FULL');
ALTER TABLE "user_sessions" ADD COLUMN "reauthenticated" timestamp;
ALTER TABLE "user_sessions" ADD COLUMN "reauthentication_level" "user_session_reauthentication_level";