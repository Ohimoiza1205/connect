-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "breakoutCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "breakoutEndsAt" TIMESTAMP(3),
ADD COLUMN     "cameraAllowed" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "chatAllowed" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "unmuteAllowed" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "meeting_attendee" ADD COLUMN     "breakout" INTEGER,
ADD COLUMN     "talkAllowed" BOOLEAN NOT NULL DEFAULT false;

