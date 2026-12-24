BEGIN;
-- Polls, questions with votes and a shared countdown in calls (D-081).
-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "timerEndsAt" TIMESTAMP(3),
ADD COLUMN     "timerSeconds" INTEGER;

-- CreateTable
CREATE TABLE "meeting_poll" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "authorId" TEXT,
    "question" TEXT NOT NULL,
    "options" TEXT[],
    "multiple" BOOLEAN NOT NULL DEFAULT false,
    "anonymous" BOOLEAN NOT NULL DEFAULT true,
    "correct" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "state" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "meeting_poll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_poll_vote" (
    "pollId" TEXT NOT NULL,
    "voterKey" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT,
    "choices" INTEGER[],

    CONSTRAINT "meeting_poll_vote_pkey" PRIMARY KEY ("pollId","voterKey")
);

-- CreateTable
CREATE TABLE "meeting_question" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "authorId" TEXT,
    "askerKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_question_vote" (
    "questionId" TEXT NOT NULL,
    "voterKey" TEXT NOT NULL,

    CONSTRAINT "meeting_question_vote_pkey" PRIMARY KEY ("questionId","voterKey")
);

-- CreateIndex
CREATE INDEX "meeting_poll_meetingId_day_idx" ON "meeting_poll"("meetingId", "day");

-- CreateIndex
CREATE INDEX "meeting_poll_authorId_idx" ON "meeting_poll"("authorId");

-- CreateIndex
CREATE INDEX "meeting_poll_vote_userId_idx" ON "meeting_poll_vote"("userId");

-- CreateIndex
CREATE INDEX "meeting_question_meetingId_day_idx" ON "meeting_question"("meetingId", "day");

-- CreateIndex
CREATE INDEX "meeting_question_authorId_idx" ON "meeting_question"("authorId");

-- AddForeignKey
ALTER TABLE "meeting_poll" ADD CONSTRAINT "meeting_poll_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_poll" ADD CONSTRAINT "meeting_poll_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_poll_vote" ADD CONSTRAINT "meeting_poll_vote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "meeting_poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_poll_vote" ADD CONSTRAINT "meeting_poll_vote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_question" ADD CONSTRAINT "meeting_question_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_question" ADD CONSTRAINT "meeting_question_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_question_vote" ADD CONSTRAINT "meeting_question_vote_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "meeting_question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
