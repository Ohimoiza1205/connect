-- CreateTable
CREATE TABLE "error_count" (
    "id" TEXT NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "route" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "digest" TEXT,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_count_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "error_count_lastAt_idx" ON "error_count"("lastAt");

-- CreateIndex
CREATE UNIQUE INDEX "error_count_hour_route_kind_name_key" ON "error_count"("hour", "route", "kind", "name");

