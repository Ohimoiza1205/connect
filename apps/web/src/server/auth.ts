import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { accountsEnv, googleEnv } from "@/lib/env";
import { appOrigins } from "@/lib/front";
import { audit } from "./audit";
import { admission } from "./admission";
import { db } from "./db";
import { sendNow } from "./email/outbox";
import { signInCodeEmail } from "./mail";

/** Sign-in codes: 6 digits, 10 minutes, 5 tries, stored hashed (SEC-07). */
export const OTP_SECONDS = 600;

/** Carries the visitor's checked address to Better Auth's own limits. */
export const CLIENT_IP_HEADER = "x-connect-client-ip";

/** A display name someone typed: one line, no control or direction characters, at most 80. */
export function cleanName(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function createAuth() {
  const env = accountsEnv();
  const keys = googleEnv();
  // On a shared computer Google would otherwise take whoever is signed in there without asking.
  const google = keys ? { google: { ...keys, prompt: "select_account" as const } } : {};

  return betterAuth({
    // A Google sign-in that fails before it knows where to go back to.
    onAPIError: { errorURL: `${env.APP_URL}/sign-in` },
    appName: "Connect",
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: appOrigins(),
    database: prismaAdapter(db(), { provider: "postgresql" }),
    // No passwords by default (D-016). Optional passwords arrive with ACC-04.
    emailAndPassword: { enabled: false },
    socialProviders: google,
    account: {
      // Google accounts link to an existing account only when Google says the email is verified
      // (SEC-06). No "trusted" providers: those would link without that check.
      accountLinking: { enabled: true },
      // Google's keys to the person's account there are never kept (see databaseHooks.account).
      updateAccountOnSignIn: false,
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
        // Per network. High enough for a whole class behind one school address; the limits for
        // each email address are in sign-in-limits.ts.
        "/email-otp/send-verification-otp": { window: 60, max: 100 },
        "/sign-in/email-otp": { window: 60, max: 150 },
        "/sign-in/social": { window: 60, max: 100 },
      },
    },
    // Set by our own route handler from the proxy chain (ip.ts), never by the visitor.
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    databaseHooks: {
      account: {
        create: {
          // Google is only asked who someone is, once. Whoever steals the database finds no way
          // into anybody's Google account (D-091).
          before: async (account) => ({
            data: {
              ...account,
              accessToken: null,
              refreshToken: null,
              idToken: null,
              accessTokenExpiresAt: null,
              refreshTokenExpiresAt: null,
            },
          }),
        },
      },
      user: {
        create: {
          // Pictures are not used anywhere, so they are not kept (PRIV: collect less).
          before: async (user) => {
            // Google lets people add an address that they never confirmed. An account in someone
            // else's name must not come out of that (ACC-03).
            if (!user.emailVerified) {
              throw new APIError("FORBIDDEN", {
                code: "EMAIL_NOT_CONFIRMED",
                message: "Google has not confirmed this email address.",
              });
            }
            // Checked here, after the emailed code was right, so asking for a code never tells a
            // stranger whether an address has an account.
            const may = await admission(user.email);
            if (may === "paused") {
              throw new APIError("FORBIDDEN", {
                code: "SIGNUPS_PAUSED",
                message: "New accounts are paused for now.",
              });
            }
            if (may === "not_invited") {
              throw new APIError("FORBIDDEN", {
                code: "NOT_INVITED",
                message: "Connect is by invitation for now.",
              });
            }
            return { data: { ...user, name: cleanName(user.name ?? ""), image: null } };
          },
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
        // Asking again sends the same code again while it lasts, so a stranger who types someone
        // else's address cannot replace the code that person is about to enter. That needs the
        // code to be readable by the server: it is encrypted with BETTER_AUTH_SECRET.
        storeOTP: "encrypted",
        resendStrategy: "reuse",
        rateLimit: { window: 60, max: 100 },
        overrideDefaultEmailVerification: true,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") return;
          // Not awaited, so response time does not reveal whether an email was sent.
          void sendNow("sign_in_code", signInCodeEmail(email, otp)).catch((error: unknown) =>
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
