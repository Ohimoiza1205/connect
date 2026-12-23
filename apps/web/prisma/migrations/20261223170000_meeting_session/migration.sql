-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "seenLiveAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "meeting_attendee" ADD COLUMN     "askFirst" BOOLEAN NOT NULL DEFAULT false;

