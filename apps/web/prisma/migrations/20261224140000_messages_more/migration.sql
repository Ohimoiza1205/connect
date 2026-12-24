BEGIN;

-- AlterTable
ALTER TABLE "direct_message" ADD COLUMN     "replyToId" TEXT,
ADD COLUMN     "voiceSeconds" INTEGER;

-- CreateTable
CREATE TABLE "message_reaction" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" INTEGER NOT NULL,

    CONSTRAINT "message_reaction_pkey" PRIMARY KEY ("messageId","userId")
);

-- CreateTable
CREATE TABLE "later_message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "refused" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "later_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "message_reaction_userId_idx" ON "message_reaction"("userId");

-- CreateIndex
CREATE INDEX "later_message_refused_sendAt_idx" ON "later_message"("refused", "sendAt");

-- CreateIndex
CREATE INDEX "later_message_conversationId_authorId_idx" ON "later_message"("conversationId", "authorId");

-- CreateIndex
CREATE INDEX "later_message_authorId_idx" ON "later_message"("authorId");

-- CreateIndex
CREATE INDEX "direct_message_replyToId_idx" ON "direct_message"("replyToId");

-- AddForeignKey
ALTER TABLE "direct_message" ADD CONSTRAINT "direct_message_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "direct_message"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reaction" ADD CONSTRAINT "message_reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "direct_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reaction" ADD CONSTRAINT "message_reaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "later_message" ADD CONSTRAINT "later_message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "later_message" ADD CONSTRAINT "later_message_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


COMMIT;
