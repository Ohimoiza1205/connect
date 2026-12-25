BEGIN;
-- A lesson replay can be paused (D-096). The lesson's own clock stands still meanwhile.
-- AlterTable
ALTER TABLE "lesson_replay" ADD COLUMN     "pausedAt" TIMESTAMP(3),
ADD COLUMN     "pausedMs" INTEGER NOT NULL DEFAULT 0;
COMMIT;
