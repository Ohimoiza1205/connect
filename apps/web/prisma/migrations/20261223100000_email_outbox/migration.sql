-- CreateTable
CREATE TABLE "email_job" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'queued',
    "payload" TEXT,
    "toHash" TEXT NOT NULL,
    "dedupeKey" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "email_job_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_job_dedupeKey_key" ON "email_job"("dedupeKey");

-- CreateIndex
CREATE INDEX "email_job_state_nextAt_idx" ON "email_job"("state", "nextAt");

-- CreateIndex
CREATE INDEX "email_job_toHash_idx" ON "email_job"("toHash");

-- CreateIndex
CREATE INDEX "email_job_finishedAt_idx" ON "email_job"("finishedAt");

