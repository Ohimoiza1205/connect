BEGIN;
-- One small picture of an adult's own (D-092). Made again from the pixels on our server.
CREATE TABLE "profile_photo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_photo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "profile_photo_userId_key" ON "profile_photo"("userId");
ALTER TABLE "profile_photo" ADD CONSTRAINT "profile_photo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Staff took a photo away and this person may not add another one.
ALTER TABLE "user" ADD COLUMN "photoOff" BOOLEAN NOT NULL DEFAULT false;
COMMIT;
