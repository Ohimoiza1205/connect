BEGIN;
-- One person may draw on the meeting's whiteboard while everyone else watches.
ALTER TABLE "meeting_attendee" ADD COLUMN "drawAllowed" BOOLEAN NOT NULL DEFAULT false;
COMMIT;
