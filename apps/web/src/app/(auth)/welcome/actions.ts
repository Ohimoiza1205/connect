"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { notifyNewSignup } from "@/server/admin/notify";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { ADULT_AGE, ageFromMonthYear, ageOutcome, todayUtc } from "@/server/age";
import { audit } from "@/server/audit";
import { recordSignupConsent } from "@/server/consent";
import { normaliseEmail, sameMailbox, randomToken, sha256 } from "@/server/crypto";
import { cleanName } from "@/server/auth";
import { codeKeyPrefix } from "@/server/sign-in-limits";
import { db } from "@/server/db";
import { queueEmails } from "@/server/email/outbox";
import { guardianRequestEmail } from "@/server/mail";
import { getSession } from "@/server/session";

export type OnboardingResult =
  { ok: true; next: "home" | "guardian" } | { ok: false; error: string };

/** On this browser, a new account can be made again after a day. */
const TRY_LATER = "connect_try_later";

const aboutSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "That name is too long.")
    .transform(cleanName)
    .pipe(z.string().min(1, "Please enter your name.")),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(1900),
  timeZone: z.string().max(64).optional(),
});

function validTimeZone(tz: string | undefined): string | null {
  if (!tz) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/** Remove everything about a person under the minimum age (F1: "nothing stored"). */
async function eraseUnderAge(userId: string, email: string) {
  const prisma = db();
  await prisma.$transaction([
    prisma.verification.deleteMany({ where: { identifier: { contains: normaliseEmail(email) } } }),
    prisma.rateBucket.deleteMany({ where: { key: { startsWith: codeKeyPrefix(email) } } }),
    prisma.auditEvent.deleteMany({ where: { OR: [{ actorId: userId }, { targetId: userId }] } }),
    prisma.user.delete({ where: { id: userId } }), // sessions, accounts and consents cascade
  ]);
  const jar = await cookies();
  for (const c of jar.getAll()) if (c.name.includes("better-auth")) jar.delete(c.name);
  // A record with no personal data, so we can count how often the age gate stops someone.
  await audit("under_minimum_age_stopped");
}

export async function completeOnboarding(input: {
  name: string;
  month: string;
  year: string;
  timeZone?: string;
}): Promise<OnboardingResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Your sign-in has expired. Please sign in again." };
  if (session.user.onboardedAt) return { ok: true, next: "home" };
  // Paused by staff before finishing sign-up: finishing it must not switch the account back on.
  if (session.user.status !== "active") {
    return { ok: false, error: "This account is paused, so it cannot be set up right now." };
  }

  const parsed = aboutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your details." };
  }
  const { name, month, year } = parsed.data;
  const today = todayUtc();
  if (year > today.y || (year === today.y && month > today.m)) {
    return { ok: false, error: "Please check your date of birth." };
  }

  const age = ageFromMonthYear({ y: year, m: month }, today);
  const outcome = ageOutcome(age);
  const jar = await cookies();
  if (outcome === "too_young" || jar.has(TRY_LATER)) {
    // Without this, the answer to "you are too young" is another birthday. It holds no date and no
    // name, and stops only new accounts (D-063).
    // Not renewed: a parent who tries as well does not wait longer for it.
    if (!jar.has(TRY_LATER))
      jar.set(TRY_LATER, "1", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/welcome",
        maxAge: 86_400,
      });
    await eraseUnderAge(session.user.id, session.user.email);
    // A server redirect, not a client step: clearing the cookies makes Next re-render this
    // route, and without a session the welcome page would send them to sign in instead.
    redirect("/too-young");
  }

  // Only from the untouched state: a second submit, or a pause that lands meanwhile, wins.
  const saved = await db().user.updateMany({
    where: { id: session.user.id, onboardedAt: null, status: "active" },
    data: {
      name,
      // Only month and year are asked; day 1 is stored as a placeholder (see age.ts).
      birthDate: new Date(Date.UTC(year, month - 1, 1)),
      isMinor: age < ADULT_AGE,
      status: outcome === "needs_guardian" ? "pending_guardian" : "active",
      timeZone: validTimeZone(parsed.data.timeZone),
      onboardedAt: new Date(),
    },
  });
  if (saved.count !== 1) {
    return {
      ok: false,
      error: "Something changed while you were signing up. Please sign in again.",
    };
  }
  await recordSignupConsent(session.user.id);
  await audit("onboarding_completed", { actorId: session.user.id, headers: await headers() });
  // Not awaited: staff notification emails must not slow down sign-up.
  void notifyNewSignup({ id: session.user.id, name, email: session.user.email });
  return { ok: true, next: outcome === "needs_guardian" ? "guardian" : "home" };
}

const GUARDIAN_LINK_DAYS = 7;

export async function requestGuardian(
  guardianEmail: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession();
  if (!session || session.user.status !== "pending_guardian") {
    return { ok: false, error: "Your sign-in has expired. Please sign in again." };
  }
  const email = z.email().safeParse(normaliseEmail(guardianEmail));
  if (!email.success) return { ok: false, error: "Please enter a valid email address." };
  if (sameMailbox(email.data, session.user.email)) {
    return { ok: false, error: "Please use your parent or guardian's own email address." };
  }
  const prisma = db();
  const today = await prisma.guardianRequest.count({
    where: {
      userId: session.user.id,
      createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });
  if (today >= 3)
    return { ok: false, error: "You can send 3 requests a day. Please try again tomorrow." };

  const token = randomToken();
  await prisma.guardianRequest.create({
    data: {
      userId: session.user.id,
      guardianEmail: email.data,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + GUARDIAN_LINK_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  const link = `${serverEnv().APP_URL.replace(/\/$/, "")}/guardian/${token}`;
  await queueEmails([
    { kind: "guardian", email: guardianRequestEmail(email.data, session.user.name, link) },
  ]);
  await audit("guardian_requested", { actorId: session.user.id, headers: await headers() });
  return { ok: true };
}
