-- CreateTable
CREATE TABLE "meeting_day" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_note" (
    "id" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_todo" (
    "id" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "giverId" TEXT,
    "text" TEXT NOT NULL,
    "dueOn" TEXT,
    "doneAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_todo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "meeting_day_day_idx" ON "meeting_day"("day");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_day_meetingId_day_key" ON "meeting_day"("meetingId", "day");

-- CreateIndex
CREATE INDEX "meeting_note_dayId_createdAt_idx" ON "meeting_note"("dayId", "createdAt");

-- CreateIndex
CREATE INDEX "meeting_note_authorId_idx" ON "meeting_note"("authorId");

-- CreateIndex
CREATE INDEX "meeting_todo_dayId_createdAt_idx" ON "meeting_todo"("dayId", "createdAt");

-- CreateIndex
CREATE INDEX "meeting_todo_ownerId_doneAt_idx" ON "meeting_todo"("ownerId", "doneAt");

-- CreateIndex
CREATE INDEX "meeting_todo_giverId_idx" ON "meeting_todo"("giverId");

-- AddForeignKey
ALTER TABLE "meeting_day" ADD CONSTRAINT "meeting_day_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_note" ADD CONSTRAINT "meeting_note_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "meeting_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_note" ADD CONSTRAINT "meeting_note_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_todo" ADD CONSTRAINT "meeting_todo_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "meeting_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_todo" ADD CONSTRAINT "meeting_todo_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_todo" ADD CONSTRAINT "meeting_todo_giverId_fkey" FOREIGN KEY ("giverId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

