BEGIN;

-- AlterTable
ALTER TABLE "meeting" ADD COLUMN     "bookedById" TEXT;

-- CreateTable
CREATE TABLE "booking_page" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 30,
    "breakMin" INTEGER NOT NULL DEFAULT 0,
    "noticeHours" INTEGER NOT NULL DEFAULT 4,
    "daysAhead" INTEGER NOT NULL DEFAULT 30,
    "hours" JSONB NOT NULL,
    "timeZone" TEXT NOT NULL,
    "open" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "booking_page_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_page_userId_key" ON "booking_page"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_page_code_key" ON "booking_page"("code");

-- CreateIndex
CREATE INDEX "meeting_bookedById_idx" ON "meeting"("bookedById");

-- AddForeignKey
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_bookedById_fkey" FOREIGN KEY ("bookedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_page" ADD CONSTRAINT "booking_page_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


COMMIT;
