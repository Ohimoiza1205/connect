-- DropForeignKey
ALTER TABLE "user_report" DROP CONSTRAINT "user_report_reporterId_fkey";

-- DropForeignKey
ALTER TABLE "user_report" DROP CONSTRAINT "user_report_targetId_fkey";

-- AlterTable
ALTER TABLE "user_report" ADD COLUMN     "closedById" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "outcome" TEXT,
ALTER COLUMN "reporterId" DROP NOT NULL,
ALTER COLUMN "targetId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "brake" (
    "key" TEXT NOT NULL,
    "on" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "staffId" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brake_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "user_report_targetId_idx" ON "user_report"("targetId");

-- AddForeignKey
ALTER TABLE "user_report" ADD CONSTRAINT "user_report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_report" ADD CONSTRAINT "user_report_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

