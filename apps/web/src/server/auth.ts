import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { accountsEnv } from "@/lib/env";
import { audit } from "./audit";
import { normaliseEmail, sha256 } from "./crypto";
import { db } from "./db";
import { sendEmail, signInCodeEmail } from "./mail";
import { mayResend } from "./otp-throttle";

/** Sign-in codes: 6 digits, 10 minutes, 5 tries, stored hashed (SEC-07). */
export const OTP_SECONDS = 600;

async function sendCode(email: string, otp: string) {
  const emailHash = sha256(normaliseEmail(email));
  const recent = await db().emailSendLog.findMany({
    where: { emailHash, sentAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    select: { sentAt: true },
  });
  // Over the limit: quietly send nothing. The response is the same either way (SEC-04, SEC-07).
  if (
    !mayResend(
      recent.map((r) => r.sentAt),
      new Date(),
    )
  )
    return;
  await db().emailSendLog.create({ data: { emailHash } });
  await sendEmail(signInCodeEmail(email, otp));
}

function createAuth() {
  const env = accountsEnv();
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {};

  return betterAuth({
    appName: "Connect",
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_URL],
    database: prismaAdapter(db(), { provider: "postgresql" }),
    // No passwords by default (D-016). Optional passwords arrive with ACC-04.
    emailAndPassword: { enabled: false },
    socialProviders: google,
    account: {
      // Google accounts link to an existing account only when both emails are verified (SEC-06).
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    user: {
      additionalFields: {
        birthDate: { type: "date", required: false, input: false },
        status: { type: "string", required: false, defaultValue: "active", input: false },
        isMinor: { type: "boolean", required: false, defaultValue: false, input: false },
        timeZone: { type: "string", required: false, input: false },
        language: { type: "string", required: false, defaultValue: "en", input: false },
        onboardedAt: { type: "date", required: false, input: false },
        deletionRequestedAt: { type: "date", required: false, input: false },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // Sensitive actions such as deleting the account need a sign-in from the last 15 minutes.
      freshAge: 60 * 15,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/email-otp/send-verification-otp": { window: 60, max: 5 },
        "/sign-in/email-otp": { window: 60, max: 10 },
        "/sign-in/social": { window: 60, max: 10 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user, ctx) => {
            await audit("account_created", { actorId: user.id, headers: ctx?.request?.headers });
          },
        },
      },
      session: {
        create: {
          after: async (session, ctx) => {
            await audit("signed_in", {
              actorId: session.userId,
              headers: ctx?.request?.headers,
              ip: session.ipAddress,
            });
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: OTP_SECONDS,
        allowedAttempts: 5,
        storeOTP: "hashed",
        rateLimit: { window: 60, max: 5 },
        overrideDefaultEmailVerification: true,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in" && type !== "email-verification") return;
          // Not awaited, so response time does not reveal whether an email was sent.
          void sendCode(email, otp).catch((error: unknown) =>
            console.error("sign-in code email failed", error),
          );
        },
      }),
      nextCookies(), // must stay last
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { connectAuth?: Auth };

/** The Better Auth instance, created on first use so builds do not need a database. */
export function auth(): Auth {
  globalForAuth.connectAuth ??= createAuth();
  return globalForAuth.connectAuth;
}

export type Session = Auth["$Infer"]["Session"];
