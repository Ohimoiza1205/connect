BEGIN;
-- Addresses the owner invited to make an account while Connect is open by invitation only (D-072).
-- A row goes as soon as the account is made, or after 60 days.
CREATE TABLE "signup_invite" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "staffId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailedAt" TIMESTAMP(3),

    CONSTRAINT "signup_invite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "signup_invite_email_key" ON "signup_invite"("email");
COMMIT;
