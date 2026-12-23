-- AlterTable
ALTER TABLE "staff_login_code" ADD COLUMN     "browserHash" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "deletionByStaff" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "email_send_log";

-- CreateTable
CREATE TABLE "rate_bucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_bucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "rate_bucket_expiresAt_idx" ON "rate_bucket"("expiresAt");

-- CreateIndex
CREATE INDEX "assignment_dueAt_idx" ON "assignment"("dueAt");

-- CreateIndex
CREATE INDEX "assignment_authorId_idx" ON "assignment"("authorId");

-- CreateIndex
CREATE INDEX "audit_event_targetId_createdAt_idx" ON "audit_event"("targetId", "createdAt");

-- CreateIndex
CREATE INDEX "class_comment_authorId_idx" ON "class_comment"("authorId");

-- CreateIndex
CREATE INDEX "class_material_authorId_idx" ON "class_material"("authorId");

-- CreateIndex
CREATE INDEX "class_post_authorId_idx" ON "class_post"("authorId");

-- CreateIndex
CREATE INDEX "direct_call_callerId_idx" ON "direct_call"("callerId");

-- CreateIndex
CREATE INDEX "direct_call_meetingId_idx" ON "direct_call"("meetingId");

-- CreateIndex
CREATE INDEX "direct_message_authorId_idx" ON "direct_message"("authorId");

-- CreateIndex
CREATE INDEX "meeting_status_recurrence_startsAt_idx" ON "meeting"("status", "recurrence", "startsAt");

-- CreateIndex
CREATE INDEX "meeting_attendee_userId_idx" ON "meeting_attendee"("userId");

-- CreateIndex
CREATE INDEX "notification_createdAt_idx" ON "notification"("createdAt");

-- CreateIndex
CREATE INDEX "submission_comment_authorId_idx" ON "submission_comment"("authorId");

-- CreateIndex
CREATE INDEX "user_createdAt_idx" ON "user"("createdAt");

-- CreateIndex
CREATE INDEX "user_deletionRequestedAt_idx" ON "user"("deletionRequestedAt");


-- Class teachers used to be stored as co-hosts when they first joined their class meeting, and
-- kept that after leaving the class. Their role now follows the class each time.
UPDATE "meeting_attendee" SET "role" = 'participant'
WHERE "role" IN ('cohost', 'host')
  AND "meetingId" IN (SELECT "meetingId" FROM "classroom" WHERE "meetingId" IS NOT NULL);

-- Deletions staff started before this column existed stay theirs to cancel.
UPDATE "user" u SET "deletionByStaff" = true
WHERE u."deletionRequestedAt" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "audit_event" a
    WHERE a."action" = 'admin_marked_for_deletion'
      AND a."targetId" = u."id"
      AND a."createdAt" >= u."deletionRequestedAt" - interval '1 minute'
  );
