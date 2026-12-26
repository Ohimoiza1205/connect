BEGIN;
-- What Admin knows about finished calls (D-100): times and counts, never content.
-- CreateTable
CREATE TABLE "call_record" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "hostId" TEXT,
    "codeEnd" TEXT NOT NULL,
    "repeats" BOOLEAN NOT NULL DEFAULT false,
    "plannedAt" TIMESTAMP(3),
    "plannedMin" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "ending" TEXT,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "people" INTEGER NOT NULL DEFAULT 0,
    "guests" INTEGER NOT NULL DEFAULT 0,
    "phones" INTEGER NOT NULL DEFAULT 0,
    "peak" INTEGER NOT NULL DEFAULT 0,
    "personSec" INTEGER NOT NULL DEFAULT 0,
    "hostWait" INTEGER,
    "troubled" INTEGER NOT NULL DEFAULT 0,
    "lost" INTEGER NOT NULL DEFAULT 0,
    "seenMin" INTEGER NOT NULL DEFAULT 0,
    "peopleMin" INTEGER NOT NULL DEFAULT 0,
    "cameraMin" INTEGER NOT NULL DEFAULT 0,
    "boardMin" INTEGER NOT NULL DEFAULT 0,
    "screenMin" INTEGER NOT NULL DEFAULT 0,
    "recordMin" INTEGER NOT NULL DEFAULT 0,
    "roomsMin" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "call_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_stay" (
    "id" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "userId" TEXT,
    "role" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL,
    "leftAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3) NOT NULL,
    "device" TEXT,
    "browser" TEXT,
    "joinMs" INTEGER,
    "lost" INTEGER NOT NULL DEFAULT 0,
    "weakSec" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "call_stay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_pulse" (
    "callId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "people" INTEGER NOT NULL,
    "cameras" INTEGER NOT NULL DEFAULT 0,
    "mics" INTEGER NOT NULL DEFAULT 0,
    "screens" INTEGER NOT NULL DEFAULT 0,
    "rooms" INTEGER NOT NULL DEFAULT 1,
    "board" BOOLEAN NOT NULL DEFAULT false,
    "recording" BOOLEAN NOT NULL DEFAULT false,
    "weak" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "call_pulse_pkey" PRIMARY KEY ("callId","at")
);

-- CreateIndex
CREATE INDEX "call_record_startedAt_idx" ON "call_record"("startedAt");

-- CreateIndex
CREATE INDEX "call_record_endedAt_idx" ON "call_record"("endedAt");

-- CreateIndex
CREATE INDEX "call_record_hostId_idx" ON "call_record"("hostId");

-- CreateIndex
CREATE INDEX "call_record_meetingId_startedAt_idx" ON "call_record"("meetingId", "startedAt");

-- CreateIndex
CREATE INDEX "call_stay_callId_idx" ON "call_stay"("callId");

-- CreateIndex
CREATE INDEX "call_stay_userId_joinedAt_idx" ON "call_stay"("userId", "joinedAt");

-- CreateIndex
CREATE INDEX "call_stay_joinedAt_idx" ON "call_stay"("joinedAt");

-- CreateIndex
CREATE INDEX "call_pulse_at_idx" ON "call_pulse"("at");

-- AddForeignKey
ALTER TABLE "call_record" ADD CONSTRAINT "call_record_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_stay" ADD CONSTRAINT "call_stay_callId_fkey" FOREIGN KEY ("callId") REFERENCES "call_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_stay" ADD CONSTRAINT "call_stay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_pulse" ADD CONSTRAINT "call_pulse_callId_fkey" FOREIGN KEY ("callId") REFERENCES "call_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
