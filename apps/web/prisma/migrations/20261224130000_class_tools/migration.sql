BEGIN;
-- Quizzes, rubrics, saved comments, topics and work that is given out later (D-081).
-- AlterTable
ALTER TABLE "assignment" ADD COLUMN     "publishAt" TIMESTAMP(3),
ADD COLUMN     "quiz" JSONB,
ADD COLUMN     "rubric" JSONB,
ADD COLUMN     "topic" TEXT;

-- AlterTable
ALTER TABLE "class_post" ADD COLUMN     "sendAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "submission" ADD COLUMN     "answers" JSONB,
ADD COLUMN     "parts" JSONB,
ADD COLUMN     "returnedParts" JSONB;

-- CreateTable
CREATE TABLE "saved_comment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_comment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_comment_userId_createdAt_idx" ON "saved_comment"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "assignment_publishAt_idx" ON "assignment"("publishAt");

-- CreateIndex
CREATE INDEX "class_post_sendAt_idx" ON "class_post"("sendAt");

-- AddForeignKey
ALTER TABLE "saved_comment" ADD CONSTRAINT "saved_comment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
