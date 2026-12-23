-- CreateTable
CREATE TABLE "meeting_visit" (
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,

    CONSTRAINT "meeting_visit_pkey" PRIMARY KEY ("meetingId","userId","day")
);

-- CreateIndex
CREATE INDEX "meeting_visit_userId_idx" ON "meeting_visit"("userId");

-- CreateIndex
CREATE INDEX "meeting_visit_day_idx" ON "meeting_visit"("day");

-- AddForeignKey
ALTER TABLE "meeting_visit" ADD CONSTRAINT "meeting_visit_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_visit" ADD CONSTRAINT "meeting_visit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- People who were in a meeting before this was kept: the day they first came.
INSERT INTO "meeting_visit" ("meetingId", "userId", "day")
SELECT DISTINCT a."meetingId", a."userId",
  to_char(a."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE m."timeZone", 'YYYY-MM-DD')
FROM "meeting_attendee" a
JOIN "meeting" m ON m."id" = a."meetingId"
WHERE a."userId" IS NOT NULL AND a."state" IN ('admitted', 'ended') AND m."kind" <> 'call'
ON CONFLICT DO NOTHING;
