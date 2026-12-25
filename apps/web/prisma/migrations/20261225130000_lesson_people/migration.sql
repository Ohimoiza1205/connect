BEGIN;
-- Outside a class, a lesson replay opens only for who was there while it was kept (D-096).
-- CreateTable
CREATE TABLE "replay_person" (
    "replayId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "replay_person_pkey" PRIMARY KEY ("replayId","userId")
);

-- CreateIndex
CREATE INDEX "replay_person_userId_idx" ON "replay_person"("userId");

-- AddForeignKey
ALTER TABLE "replay_person" ADD CONSTRAINT "replay_person_replayId_fkey" FOREIGN KEY ("replayId") REFERENCES "lesson_replay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_person" ADD CONSTRAINT "replay_person_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
