BEGIN;
-- An assignment is written with its files first and given to the class after. The version of
-- Connect before this one gives it out at once, which is what the default does for it.
ALTER TABLE "assignment" ADD COLUMN "publishedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
UPDATE "assignment" SET "publishedAt" = "createdAt";

-- What a teacher writes on handed-in work: theirs until they return it.
CREATE TABLE "work_mark" (
  "itemId" TEXT NOT NULL,
  "draft" JSONB NOT NULL,
  "draftBasis" TEXT,
  "returned" JSONB,
  "returnedBasis" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "work_mark_pkey" PRIMARY KEY ("itemId"),
  CONSTRAINT "work_mark_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "submission_item"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Someone the owner gave a whiteboard to by name keeps it when the link is off.
ALTER TABLE "board_member" ADD COLUMN "direct" BOOLEAN NOT NULL DEFAULT false;
COMMIT;
