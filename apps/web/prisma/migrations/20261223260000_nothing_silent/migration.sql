BEGIN;

-- Every grade that was given back stays readable for the teachers, also after a new one (D-067).
CREATE TABLE "returned_grade" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "byId" TEXT,
    "grade" DOUBLE PRECISION,
    "feedback" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "returned_grade_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "returned_grade_submissionId_at_idx" ON "returned_grade"("submissionId", "at");
CREATE INDEX "returned_grade_byId_idx" ON "returned_grade"("byId");
ALTER TABLE "returned_grade" ADD CONSTRAINT "returned_grade_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "returned_grade" ADD CONSTRAINT "returned_grade_byId_fkey" FOREIGN KEY ("byId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- What was returned before this table existed. Who did it is not known.
INSERT INTO "returned_grade" ("id", "submissionId", "grade", "feedback", "at")
SELECT gen_random_uuid()::text, "id", "returnedGrade", "returnedFeedback", "returnedAt"
FROM "submission" WHERE "returnedAt" IS NOT NULL;

-- Minutes of video calls, added up for everybody together (the free plan has a monthly limit).
CREATE TABLE "call_minutes" (
    "day" DATE NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "call_minutes_pkey" PRIMARY KEY ("day")
);

COMMIT;
