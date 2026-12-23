BEGIN;
-- A person a teacher removed from a class (D-063): the class code alone does not let them back in.
CREATE TABLE "class_removal" (
  "classId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "removedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "class_removal_pkey" PRIMARY KEY ("classId", "userId")
);
CREATE INDEX "class_removal_userId_idx" ON "class_removal"("userId");
ALTER TABLE "class_removal" ADD CONSTRAINT "class_removal_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classroom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "class_removal" ADD CONSTRAINT "class_removal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reports from anywhere, also by and about people without an account.
ALTER TABLE "user_report" ADD COLUMN "place" TEXT;
ALTER TABLE "user_report" ADD COLUMN "reporterGuest" TEXT;
ALTER TABLE "user_report" ADD COLUMN "targetGuest" TEXT;

-- The sign-in a person used to enter a call. When that device is signed out, it leaves the call.
ALTER TABLE "meeting_attendee" ADD COLUMN "sessionId" TEXT;
COMMIT;
