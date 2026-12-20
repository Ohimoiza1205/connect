-- AlterTable
ALTER TABLE "user" ADD COLUMN     "tipsOff" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "meeting" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3),
    "durationMin" INTEGER NOT NULL DEFAULT 30,
    "timeZone" TEXT NOT NULL DEFAULT 'UTC',
    "recurrence" TEXT NOT NULL DEFAULT 'none',
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "lobby" TEXT NOT NULL DEFAULT 'uninvited',
    "allowGuests" BOOLEAN NOT NULL DEFAULT true,
    "passcodeHash" TEXT,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "icsSequence" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_invite" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_invite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tip_dismissal" (
    "userId" TEXT NOT NULL,
    "tipId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tip_dismissal_pkey" PRIMARY KEY ("userId","tipId")
);

-- CreateIndex
CREATE UNIQUE INDEX "meeting_code_key" ON "meeting"("code");

-- CreateIndex
CREATE INDEX "meeting_hostId_startsAt_idx" ON "meeting"("hostId", "startsAt");

-- CreateIndex
CREATE INDEX "meeting_invite_userId_idx" ON "meeting_invite"("userId");

-- CreateIndex
CREATE INDEX "meeting_invite_email_idx" ON "meeting_invite"("email");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_invite_meetingId_email_key" ON "meeting_invite"("meetingId", "email");

-- AddForeignKey
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_invite" ADD CONSTRAINT "meeting_invite_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tip_dismissal" ADD CONSTRAINT "tip_dismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
