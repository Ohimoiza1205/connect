import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { accountsEnv } from "@/lib/env";
import { audit } from "../audit";
import { normaliseEmail, randomToken, sha256 } from "../crypto";
import { db } from "../db";
import { clientIp, truncateIp } from "../ip";
import { sendEmail, staffCodeEmail } from "../mail";
import { canStaff, type StaffAction } from "../policy/staff";
import { unseal } from "../seal";
import { verifyTotp } from "../totp";
import {
  STAFF_CODE_ATTEMPTS,
  STAFF_CODE_MINUTES,
  STAFF_CODES_PER_HOUR,
  STAFF_COOKIE,
  STAFF_SESSION_HOURS,
  staffSessionLive,
  TOTP_PURPOSE,
} from "./constants";

export type Staff = {
  id: string;
  email: string;
  name: string;
  role: string;
  notifySignups: string;
  sessionId: string;
};

const codeHash = (staffId: string, code: string) => sha256(`${staffId}:${code}`);

/** Step 1 of staff sign-in: email a 6-digit code. Same response whether or not the email is staff. */
export async function sendStaffCode(email: string): Promise<void> {
  const staff = await db().staffMember.findUnique({ where: { email: normaliseEmail(email) } });
  if (!staff || staff.removedAt) return;
  const recent = await db().staffLoginCode.count({
    where: { staffId: staff.id, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= STAFF_CODES_PER_HOUR) return;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db().staffLoginCode.create({
    data: {
      staffId: staff.id,
      codeHash: codeHash(staff.id, code),
      expiresAt: new Date(Date.now() + STAFF_CODE_MINUTES * 60 * 1000),
    },
  });
  await sendEmail(staffCodeEmail(staff.email, code));
}

/** Check an authenticator code for a staff member and remember its step so it cannot be reused. */
export async function checkStaffTotp(staffId: string, code: string): Promise<boolean> {
  const staff = await db().staffMember.findUnique({ where: { id: staffId } });
  if (!staff || staff.removedAt) return false;
  const secret = unseal(staff.totpSealed, accountsEnv().BETTER_AUTH_SECRET, TOTP_PURPOSE);
  const step = verifyTotp(secret, code.trim(), { lastUsedStep: staff.totpLastStep });
  if (step === null) return false;
  // Conditional update: two requests racing with the same code cannot both succeed.
  const updated = await db().staffMember.updateMany({
    where: {
      id: staffId,
      OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
    },
    data: { totpLastStep: step },
  });
  return updated.count === 1;
}

export type SignInResult = { ok: true } | { ok: false; error: string };
const GENERIC = "Those codes did not work. Check both and try again.";

/** Step 2: the emailed code and the authenticator code together. Starts an 8-hour session. */
export async function finishStaffSignIn(
  email: string,
  emailCode: string,
  totp: string,
): Promise<SignInResult> {
  const h = await headers();
  const staff = await db().staffMember.findUnique({ where: { email: normaliseEmail(email) } });
  const fail = async (stage: string, error = GENERIC): Promise<SignInResult> => {
    await audit("staff_sign_in_failed", {
      actorKind: "staff",
      actorId: staff?.id ?? null,
      headers: h,
      meta: { stage },
    });
    return { ok: false, error };
  };
  if (!staff || staff.removedAt) return fail("unknown");

  const pending = await db().staffLoginCode.findFirst({
    where: { staffId: staff.id, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!pending) return fail("no_code", "That code has expired. Ask for a new one.");
  if (pending.attempts >= STAFF_CODE_ATTEMPTS) {
    return fail("too_many", "Too many tries. Ask for a new code.");
  }
  const given = Buffer.from(codeHash(staff.id, emailCode.trim()));
  if (!timingSafeEqual(given, Buffer.from(pending.codeHash))) {
    await db().staffLoginCode.update({
      where: { id: pending.id },
      data: { attempts: { increment: 1 } },
    });
    return fail("email_code");
  }
  if (!(await checkStaffTotp(staff.id, totp))) {
    await db().staffLoginCode.update({
      where: { id: pending.id },
      data: { attempts: { increment: 1 } },
    });
    return fail("totp");
  }
  await db().staffLoginCode.update({ where: { id: pending.id }, data: { usedAt: new Date() } });
  await startStaffSession(staff.id);
  await audit("staff_signed_in", { actorKind: "staff", actorId: staff.id, headers: h });
  return { ok: true };
}

/** Create a staff session and set its cookie (only sent to /admin pages). */
export async function startStaffSession(staffId: string): Promise<void> {
  const h = await headers();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + STAFF_SESSION_HOURS * 60 * 60 * 1000);
  await db().staffSession.create({
    data: {
      tokenHash: sha256(token),
      staffId,
      expiresAt,
      ipPrefix: truncateIp(clientIp(h)),
      userAgent: h.get("user-agent")?.slice(0, 200) ?? null,
    },
  });
  (await cookies()).set(STAFF_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: accountsEnv().APP_URL.startsWith("https://"),
    path: "/admin",
    expires: expiresAt,
  });
}

/** The signed-in staff member for this request, or null. Removed staff and idle sessions fail. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const token = (await cookies()).get(STAFF_COOKIE)?.value;
  if (!token) return null;
  const session = await db().staffSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: { staff: true },
  });
  if (!session || session.staff.removedAt) return null;
  const now = new Date();
  if (!staffSessionLive(session, now)) {
    await db().staffSession.deleteMany({ where: { id: session.id } });
    return null;
  }
  if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
    await db().staffSession.update({ where: { id: session.id }, data: { lastSeenAt: now } });
  }
  const { staff } = session;
  return {
    id: staff.id,
    email: staff.email,
    name: staff.name,
    role: staff.role,
    notifySignups: staff.notifySignups,
    sessionId: session.id,
  };
});

/**
 * Guard for every admin page and action. Not signed in: go to the staff sign-in. Signed in without
 * permission: a 403 page, and the attempt is logged (ADM-AC-03).
 */
export async function requireStaff(action?: StaffAction): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/sign-in");
  if (action && !canStaff(staff.role, action).allowed) {
    await audit("admin_access_denied", {
      actorKind: "staff",
      actorId: staff.id,
      headers: await headers(),
      meta: { action },
    });
    forbidden();
  }
  return staff;
}

export async function signOutStaff(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(STAFF_COOKIE)?.value;
  if (token) {
    const session = await db().staffSession.findUnique({ where: { tokenHash: sha256(token) } });
    if (session) {
      await db().staffSession.delete({ where: { id: session.id } });
      await audit("staff_signed_out", { actorKind: "staff", actorId: session.staffId });
    }
  }
  jar.delete({ name: STAFF_COOKIE, path: "/admin" });
}
