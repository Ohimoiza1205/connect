BEGIN;
-- One date of a repeating meeting that is not like the others: moved, or left out (D-065).
CREATE TABLE "meeting_change" (
  "meetingId" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3),
  "durationMin" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "meeting_change_pkey" PRIMARY KEY ("meetingId", "day")
);
ALTER TABLE "meeting_change" ADD CONSTRAINT "meeting_change_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
