BEGIN;
-- A parent who approved a 12-year-old can come back: see that the account is on, and take the
-- permission back (D-066).
ALTER TABLE "user" ADD COLUMN "guardianWithdrawnAt" TIMESTAMP(3);
ALTER TABLE "guardian_request" ADD COLUMN "agreedTo" TEXT;
ALTER TABLE "guardian_request" ADD COLUMN "seenAt" TIMESTAMP(3);
ALTER TABLE "guardian_request" ADD COLUMN "closedAt" TIMESTAMP(3);
CREATE INDEX "guardian_request_guardianEmail_idx" ON "guardian_request"("guardianEmail");
CREATE TABLE "parent_access" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "parent_access_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "parent_access_tokenHash_key" ON "parent_access"("tokenHash");
CREATE INDEX "parent_access_email_idx" ON "parent_access"("email");
COMMIT;
