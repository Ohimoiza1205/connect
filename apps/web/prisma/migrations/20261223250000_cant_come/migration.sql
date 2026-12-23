BEGIN;
-- "I can't come" (D-068): said by someone who was invited, about one date or every date.
CREATE TABLE "meeting_absence" (
    "inviteId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "aboutAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_absence_pkey" PRIMARY KEY ("inviteId","day")
);
ALTER TABLE "meeting_absence" ADD CONSTRAINT "meeting_absence_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "meeting_invite"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
