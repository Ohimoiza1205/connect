BEGIN;
-- News about a time keeps the time itself, so each reader sees it on their own clock (D-065).
ALTER TABLE "notification" ADD COLUMN "aboutAt" TIMESTAMP(3);
ALTER TABLE "notification" ADD COLUMN "aboutMin" INTEGER;
ALTER TABLE "notification" ADD COLUMN "aboutRepeat" TEXT;
ALTER TABLE "notification" ADD COLUMN "wasAt" TIMESTAMP(3);
COMMIT;
