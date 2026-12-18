ALTER TABLE "runs" DROP CONSTRAINT IF EXISTS "runs_user_id_user_id_fk";--> statement-breakpoint
DROP INDEX IF EXISTS "runs_user_status_idx";--> statement-breakpoint
ALTER TABLE "runs" DROP COLUMN IF EXISTS "user_id";--> statement-breakpoint
DROP TABLE IF EXISTS "account" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "rate_limit" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "session" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verification" CASCADE;
