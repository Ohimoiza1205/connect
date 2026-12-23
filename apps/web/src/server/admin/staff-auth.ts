import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { accountsEnv } from "@/lib/env";
import { adminNext } from "@/lib/safe-next";
import { audit } from "../audit";
import { normaliseEmail, randomToken, sha256 } from "../crypto";
import { db } from "../db";
import { clientIp, truncateIp } from "../ip";
import { sendNow } from "../email/outbox";
import { staffCodeEmail } from "../mail";
import { canStaff, type StaffAction } from "../policy/staff";
import { errorText, log } from "../ops/log";
import {
  KNOWN_DEVICE_DAYS,
  KNOWN_STAFF_DEVICE_COOKIE,
  newDeviceMark,
  readDeviceMark,
} from "../known-device";
import { clearRate, consume, networkKey } from "../rate";
import { unseal } from "../seal";
import { verifyTotp } from "../totp";
import {
  STAFF_CODE_ATTEMPTS,
  STAFF_CODE_MINUTES,
  STAFF_BROWSER_COOKIE,
  STAFF_CODES_PER_HOUR,
  STAFF_CODES_PER_HOUR_TOTAL,
  STAFF_CONFIRM_TRIES,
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

/** The random cookie that ties an emailed code to the browser that asked for it. */
async function browserKey(create: boolean): Promise<string | null> {
  const jar = await cookies();
  const have = jar.get(STAFF_BROWSER_COOKIE)?.value;
  if (have && /^[\w-]{43}$/.test(have)) return have;
  if (!create) return null;
  const fresh = randomToken();
  jar.set(STAFF_BROWSER_COOKIE, fresh, {
    httpOnly: true,
    sameSite: "strict",
    secure: accountsEnv().APP_URL.startsWith("https://"),
    path: "/admin",
    maxAge: 3600,
  });
  return fresh;
}

/**
 * Step 1 of staff sign-in: email a 6-digit code. The answer comes before the address is looked up
 * or anything is sent, so neither its words nor its timing say whether the address is staff.
 * The code works only in this browser: someone else asking for codes, or guessing, cannot use up
 * the owner's tries (a lockout during an incident would be the worst time for one).
 */
export async function requestStaffCode(email: string): Promise<void> {
  const h = await headers();
  const browser = await browserKey(true);
  const network = networkKey(clientIp(h));
  const mark = (await cookies()).get(KNOWN_STAFF_DEVICE_COOKIE)?.value;
  after(async () => {
    try {
      await sendStaffCode(normaliseEmail(email), sha256(browser!), network, mark);
    } catch (error) {
      log("error", "staff_code_failed", { error: errorText(error) });
    }
  });
}

async function sendStaffCode(
  email: string,
  browserHash: string,
  network: string,
  mark: string | undefined,
) {
  if (!(await consume(`staff-code:net:${network}`, 20, 3600))) return;
  const staff = await db().staffMember.findUnique({ where: { email } });
  if (!staff || staff.removedAt) return;
  // A browser the owner has used before has its own allowance: strangers asking from many networks
  // can use up the total, and must not be able to lock the owner out with it.
  const device = readDeviceMark(mark, staff.id);
  const own = `staff-code:${staff.id}:${device ?? network}`;
  if (!(await consume(own, STAFF_CODES_PER_HOUR, 3600))) return;
  if (!device && !(await consume(`staff-code:${staff.id}:all`, STAFF_CODES_PER_HOUR_TOTAL, 3600))) {
    return;
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db().staffLoginCode.create({
    data: {
      staffId: staff.id,
      browserHash,
      codeHash: codeHash(staff.id, code),
      expiresAt: new Date(Date.now() + STAFF_CODE_MINUTES * 60 * 1000),
    },
  });
  await sendNow("staff_code", staffCodeEmail(staff.email, code));
}

/** Check an authenticator code for a staff member and remember its step so it cannot be reused. */
async function checkStaffTotp(staffId: string, code: string): Promise<boolean> {
  const staff = await db().staffMember.findUnique({ where: { id: staffId } });
  if (!staff || staff.removedAt) return false;
  let secret: string;
  try {
    secret = unseal(staff.totpSealed, accountsEnv().BETTER_AUTH_SECRET, TOTP_PURPOSE);
  } catch {
    // BETTER_AUTH_SECRET is not the one it was sealed with. docs/RUNBOOKS.md section 11.
    console.error(JSON.stringify({ level: "error", event: "authenticator_unreadable" }));
    return false;
  }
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

/**
 * A fresh authenticator code for a sensitive change (ADM-AC-04). Five wrong codes end the
 * session, so a stolen one cannot be used to guess. Returns what to tell the person, or null.
 */
export async function confirmWithTotp(staff: Staff, code: string): Promise<string | null> {
  const key = `staff-confirm:${staff.sessionId}`;
  const allowed = await consume(key, STAFF_CONFIRM_TRIES, 900);
  if (allowed && (await checkStaffTotp(staff.id, code))) {
    await clearRate(key);
    return null;
  }
  await audit("staff_confirm_failed", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
  });
  if (!allowed) {
    await db().staffSession.deleteMany({ where: { id: staff.sessionId } });
    redirect("/admin/sign-in");
  }
  return "That authenticator code did not work. Use a fresh one.";
}

export type SignInResult = { ok: true } | { ok: false; error: string };
const GENERIC = "Those codes did not work. Check both and try again, or ask for a new email code.";

/** Step 2: the emailed code and the authenticator code together. Starts an 8-hour session. */
export async function finishStaffSignIn(
  email: string,
  emailCode: string,
  totp: string,
): Promise<SignInResult> {
  const h = await headers();
  const prisma = db();
  const network = networkKey(clientIp(h));
  // One answer for every failure: details would tell a stranger which addresses are staff.
  const fail = async (stage: string, staffId: string | null): Promise<SignInResult> => {
    await audit("staff_sign_in_failed", {
      actorKind: "staff",
      actorId: staffId,
      headers: h,
      meta: { stage },
    });
    return { ok: false, error: GENERIC };
  };
  if (!(await consume(`staff-try:net:${network}`, 30, 900))) return fail("network_limit", null);
  const staff = await prisma.staffMember.findUnique({ where: { email: normaliseEmail(email) } });
  if (!staff || staff.removedAt) return fail("unknown", null);
  const browser = await browserKey(false);
  if (!browser) return fail("no_code", staff.id);

  const pending = await prisma.staffLoginCode.findFirst({
    where: {
      staffId: staff.id,
      browserHash: sha256(browser),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!pending) return fail("no_code", staff.id);
  // Claim one of the tries before looking at the codes, in one statement: any number of requests
  // at once still get five looks between them.
  const claimed = await prisma.staffLoginCode.updateMany({
    where: { id: pending.id, usedAt: null, attempts: { lt: STAFF_CODE_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (claimed.count !== 1) return fail("too_many", staff.id);
  const given = Buffer.from(codeHash(staff.id, emailCode.trim()));
  if (!timingSafeEqual(given, Buffer.from(pending.codeHash))) return fail("email_code", staff.id);
  // Past the first factor. Counted across codes, so new emails do not mean new guesses. Only
  // someone who can read the owner's mail gets this far, so a stranger cannot cause a lockout.
  if (!(await consume(`staff-totp:${staff.id}`, 10, 900))) return fail("totp_limit", staff.id);
  if (!(await checkStaffTotp(staff.id, totp))) return fail("totp", staff.id);
  const used = await prisma.staffLoginCode.updateMany({
    where: { id: pending.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) return fail("no_code", staff.id);
  await clearRate(`staff-totp:${staff.id}`);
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
  (await cookies()).set(KNOWN_STAFF_DEVICE_COOKIE, newDeviceMark(staffId), {
    httpOnly: true,
    sameSite: "strict",
    secure: accountsEnv().APP_URL.startsWith("https://"),
    path: "/admin",
    maxAge: KNOWN_DEVICE_DAYS * 86_400,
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
  if (!staff) redirect(await staffSignInPath());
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

/** Sign-in with the Admin page they asked for, so a link in an alert email still leads there. */
async function staffSignInPath(): Promise<string> {
  const asked = adminNext((await headers()).get("x-connect-path"));
  return asked === "/admin" ? "/admin/sign-in" : `/admin/sign-in?next=${encodeURIComponent(asked)}`;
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
