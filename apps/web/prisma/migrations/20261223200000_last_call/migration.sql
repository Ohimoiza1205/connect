ALTER TABLE "conversation" ADD COLUMN "lastCallAt" TIMESTAMP(3);
-- Calls made before this have a place in Messages too, where the two people already talk.
UPDATE "conversation" c SET "lastCallAt" = x.at
FROM (
  SELECT least("callerId", "calleeId") AS a, greatest("callerId", "calleeId") AS b, max("createdAt") AS at
  FROM "direct_call" WHERE state <> 'cancelled' GROUP BY 1, 2
) x
WHERE c."pairKey" = x.a || ':' || x.b OR c."pairKey" = x.b || ':' || x.a;
CREATE INDEX "direct_call_callerId_calleeId_createdAt_idx" ON "direct_call"("callerId", "calleeId", "createdAt");
DROP INDEX "direct_call_callerId_idx";
