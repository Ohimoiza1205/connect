BEGIN;
-- Someone who left a class by themselves can still block or report its teachers for 90 days (D-063).
ALTER TABLE "class_removal" ADD COLUMN "left" BOOLEAN NOT NULL DEFAULT false;
-- The name someone had when they were blocked. A new name would be a way to write to the blocker.
ALTER TABLE "user_block" ADD COLUMN "name" TEXT;
COMMIT;
