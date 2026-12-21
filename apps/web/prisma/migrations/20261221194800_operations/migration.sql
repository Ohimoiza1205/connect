-- CreateTable
CREATE TABLE "job_run" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMs" INTEGER NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "summary" JSONB,
    "error" TEXT,

    CONSTRAINT "job_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops_alert" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,

    CONSTRAINT "ops_alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_run_name_startedAt_idx" ON "job_run"("name", "startedAt");

-- CreateIndex
CREATE INDEX "ops_alert_key_resolvedAt_idx" ON "ops_alert"("key", "resolvedAt");

-- CreateIndex
CREATE INDEX "ops_alert_resolvedAt_lastAt_idx" ON "ops_alert"("resolvedAt", "lastAt");

