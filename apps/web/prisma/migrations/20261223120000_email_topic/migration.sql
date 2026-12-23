-- AlterTable
ALTER TABLE "email_job" ADD COLUMN     "topic" TEXT;

-- CreateIndex
CREATE INDEX "email_job_topic_idx" ON "email_job"("topic");

