-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "recordingBy" TEXT,
ADD COLUMN     "recordingSince" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "meeting_recording" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "attendeeId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'local',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "meeting_recording_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "meeting_recording_meetingId_startedAt_idx" ON "meeting_recording"("meetingId", "startedAt");

-- AddForeignKey
ALTER TABLE "meeting_recording" ADD CONSTRAINT "meeting_recording_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

