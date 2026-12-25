BEGIN;
-- Lesson replay: a lesson's whiteboard over time, with the voices of those who agreed (D-098).
-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "recordingKind" TEXT NOT NULL DEFAULT 'local';

-- CreateTable
CREATE TABLE "lesson_replay" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "beatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "state" TEXT NOT NULL DEFAULT 'live',
    "tries" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "sharedAt" TIMESTAMP(3),
    "tell" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "lesson_replay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replay_voice" (
    "id" TEXT NOT NULL,
    "replayId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agreedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "words" JSONB NOT NULL DEFAULT '[]',
    "loud" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "replay_voice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replay_part" (
    "id" TEXT NOT NULL,
    "replayId" TEXT NOT NULL,
    "voiceId" TEXT,
    "kind" TEXT NOT NULL,
    "run" INTEGER NOT NULL DEFAULT 0,
    "seq" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "replay_part_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replay_mark" (
    "id" TEXT NOT NULL,
    "replayId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "atMs" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "replay_mark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lesson_replay_meetingId_startedAt_idx" ON "lesson_replay"("meetingId", "startedAt");

-- CreateIndex
CREATE INDEX "lesson_replay_authorId_idx" ON "lesson_replay"("authorId");

-- CreateIndex
CREATE INDEX "lesson_replay_state_beatAt_idx" ON "lesson_replay"("state", "beatAt");

-- CreateIndex
CREATE INDEX "replay_voice_userId_idx" ON "replay_voice"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "replay_voice_replayId_userId_key" ON "replay_voice"("replayId", "userId");

-- CreateIndex
CREATE INDEX "replay_part_replayId_kind_run_seq_idx" ON "replay_part"("replayId", "kind", "run", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "replay_part_voiceId_kind_run_seq_key" ON "replay_part"("voiceId", "kind", "run", "seq");

-- CreateIndex
CREATE INDEX "replay_mark_replayId_userId_atMs_idx" ON "replay_mark"("replayId", "userId", "atMs");

-- CreateIndex
CREATE INDEX "replay_mark_userId_idx" ON "replay_mark"("userId");

-- AddForeignKey
ALTER TABLE "lesson_replay" ADD CONSTRAINT "lesson_replay_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_replay" ADD CONSTRAINT "lesson_replay_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_voice" ADD CONSTRAINT "replay_voice_replayId_fkey" FOREIGN KEY ("replayId") REFERENCES "lesson_replay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_voice" ADD CONSTRAINT "replay_voice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_part" ADD CONSTRAINT "replay_part_replayId_fkey" FOREIGN KEY ("replayId") REFERENCES "lesson_replay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_part" ADD CONSTRAINT "replay_part_voiceId_fkey" FOREIGN KEY ("voiceId") REFERENCES "replay_voice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_mark" ADD CONSTRAINT "replay_mark_replayId_fkey" FOREIGN KEY ("replayId") REFERENCES "lesson_replay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_mark" ADD CONSTRAINT "replay_mark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
