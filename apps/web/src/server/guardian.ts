import "server-only";
import { serverEnv } from "@/lib/env";
import { ERASING, WITHDRAWN_DAYS } from "./account";
import { cutConnections } from "./account-state";
import { notifyNewSignup } from "./admin/notify";
import { ADULT_AGE, ageFromMonthYear, needsGuardian, restingStatus, todayUtc } from "./age";
import { audit } from "./audit";
import { policyFingerprint, SIGNUP_POLICIES } from "./consent";
import { normaliseEmail, randomToken, sameMailbox, sha256 } from "./crypto";
import { db } from "./db";
import { queueEmails } from "./email/outbox";
import { lockUser } from "./lock-user";
import {
  askAgainEmail,
  guardianApprovedEmail,
  guardianConfirmedEmail,
  guardianRequestEmail,
  permissionRestoredEmail,
  permissionWithdrawnEmail,
  type Email,
} from "./mail";
import { claimForErasure, eraseAccount, UNAPPROVED_MINOR_DAYS } from "./privacy/deletion";
import { RESTORES_PER_DAY } from "./limits";
import { consume, networkKey } from "./rate";

/**
 * A parent's or guardian's permission for a 12-year-old (D-012, D-066): asking for it, answering,
 * and taking it back. Every answer first locks the child's account, so two answers that arrive
 * together are taken one after the other and the second finds nothing left to answer.
 */

const DAY = 24 * 60 * 60 * 1000;
const REQUEST_DAYS = 7;

const appUrl = () => serverEnv().APP_URL.replace(/\/$/, "");
export const erasedAfterWithdrawal = (at: Date) => new Date(at.getTime() + WITHDRAWN_DAYS * DAY);

const REQUEST_CHILD = {
  id: true,
  name: true,
  email: true,
  status: true,
  birthDate: true,
  createdAt: true,
  guardianWithdrawnAt: true,
} as const;

/** An undecided, unexpired request for this link token, or null. */
export async function openRequest(token: string) {
  const request = await db().guardianRequest.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: REQUEST_CHILD } },
  });
  if (!request || request.decidedAt || request.expiresAt < new Date()) return null;
  // Also while staff paused the account: a parent can always say no.
  const { status, guardianWithdrawnAt, birthDate } = request.user;
  if (birthDate && !needsGuardian(birthDate)) return null;
  if (guardianWithdrawnAt || (status !== "pending_guardian" && status !== "suspended")) return null;
  return request;
}

/** Whether this address belongs to someone under 18 on Connect: a friend cannot be the parent. */
export async function addressOfMinor(email: string): Promise<boolean> {
  const user = await db().user.findUnique({
    where: { email: normaliseEmail(email) },
    select: { birthDate: true },
  });
  if (!user?.birthDate) return false;
  const born = { y: user.birthDate.getUTCFullYear(), m: user.birthDate.getUTCMonth() + 1 };
  return ageFromMonthYear(born, todayUtc()) < ADULT_AGE;
}

/** When an account nobody says yes to is erased. A question that is still open can add two weeks. */
export function unansweredUntil(child: { createdAt: Date }, askedAgainAt: Date | null): Date {
  const from = Math.max(child.createdAt.getTime(), askedAgainAt?.getTime() ?? 0);
  return new Date(from + UNAPPROVED_MINOR_DAYS * DAY);
}

/** Ask a parent. A new request replaces the one before: only the newest link works. */
export async function askGuardian(
  child: { id: string; name: string; email: string },
  to: string,
  ip: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normaliseEmail(to);
  if (sameMailbox(email, child.email)) {
    return { ok: false, error: "Please use your parent or guardian's own email address." };
  }
  const prisma = db();
  const before = await prisma.guardianRequest.findMany({
    where: { userId: child.id, decision: { in: ["not_parent", "declined", "replaced"] } },
    select: { guardianEmail: true, decision: true },
  });
  if (before.some((r) => r.decision === "declined")) {
    return { ok: false, error: "Your parent or guardian said no, so we cannot ask again." };
  }
  if (before.some((r) => r.decision === "replaced" && sameMailbox(r.guardianEmail, email))) {
    return { ok: false, error: "Please use the address of another parent or guardian." };
  }
  if (before.some((r) => sameMailbox(r.guardianEmail, email))) {
    return {
      ok: false,
      error: "The person with this address told us that they are not your parent or guardian.",
    };
  }
  if (!(await consume(`guardian:child:${child.id}`, 3, 86_400))) {
    return { ok: false, error: "You can send 3 requests a day. Please try again tomorrow." };
  }
  // A whole class can sign up from one school, but nobody's mailbox gets more than a few.
  if (
    !(await consume(`guardian:to:${sha256(email)}`, 10, 86_400)) ||
    !(await consume(`guardian:net:${networkKey(ip)}`, 80, 86_400))
  ) {
    return { ok: false, error: "Too many requests were sent today. Please try again tomorrow." };
  }
  const token = randomToken();
  const asked = await prisma.$transaction(async (tx) => {
    await lockUser(tx, child.id);
    const now = await tx.user.findUnique({ where: { id: child.id }, select: REQUEST_CHILD });
    if (now?.status !== "pending_guardian" || now.guardianWithdrawnAt) return false;
    await tx.guardianRequest.updateMany({
      where: { userId: child.id, decidedAt: null },
      data: { decidedAt: new Date(), decision: "superseded" },
    });
    await tx.guardianRequest.create({
      data: {
        userId: child.id,
        guardianEmail: email,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + REQUEST_DAYS * DAY),
      },
    });
    return true;
  });
  if (!asked) return { ok: false, error: "This account is not waiting for a parent any more." };
  await queueEmails([
    {
      kind: "guardian",
      email: guardianRequestEmail(
        email,
        child,
        `${appUrl()}/guardian/${token}`,
        serverEnv().CONTACT_EMAIL,
      ),
    },
  ]);
  return { ok: true };
}

export type GuardianAnswer = "approved" | "declined" | "not_parent";

/** Take a parent's answer. False when there is nothing (left) to answer. */
export async function answerRequest(
  token: string,
  answer: GuardianAnswer,
  headers: Headers,
): Promise<boolean> {
  const request = await openRequest(token);
  if (!request) return false;
  const child = request.user;
  if (answer === "approved" && (await addressOfMinor(request.guardianEmail))) return false;
  // An account that was in use for a while is not gone at one press by an address that may be
  // wrong: it closes, and is erased a week later like after taking permission back.
  const slowly =
    answer === "declined" &&
    (await db().guardianRequest.count({
      where: { userId: child.id, agreedTo: { not: null } },
    })) > 0;
  const taken = await db().$transaction(async (tx) => {
    await lockUser(tx, child.id);
    const claimed = await tx.guardianRequest.updateMany({
      where: { id: request.id, decidedAt: null, expiresAt: { gt: new Date() } },
      data: {
        decidedAt: new Date(),
        decision: answer,
        ...(answer === "approved"
          ? {
              agreedTo: SIGNUP_POLICIES.map((slug) => {
                const p = policyFingerprint(slug);
                return `${p.policy} ${p.version}`;
              }).join(", "),
            }
          : {}),
      },
    });
    if (claimed.count !== 1) return false;
    // Only a waiting account: if staff paused it, it stays paused, and the approval is remembered
    // for when they let it back in.
    if (answer === "approved") {
      await tx.user.updateMany({
        where: { id: child.id, status: "pending_guardian" },
        data: { status: "active" },
      });
    }
    if (slowly) {
      await tx.user.update({ where: { id: child.id }, data: { guardianWithdrawnAt: new Date() } });
    }
    return true;
  });
  if (!taken) return false;

  if (answer === "approved") {
    await audit("guardian_approved", { targetId: child.id, headers });
    const { CONTACT_EMAIL } = serverEnv();
    await queueEmails([
      {
        kind: "guardian",
        email: guardianConfirmedEmail(
          request.guardianEmail,
          child.name,
          `${appUrl()}/parent`,
          CONTACT_EMAIL,
        ),
      },
      // Not to a paused child: they cannot sign in yet.
      ...(child.status === "pending_guardian"
        ? [
            {
              kind: "guardian" as const,
              email: guardianApprovedEmail(child.email, `${appUrl()}/home`),
            },
          ]
        : []),
    ]);
    // Staff hear about a child only once a parent has said yes.
    void notifyNewSignup(child);
  } else if (answer === "not_parent") {
    await audit("guardian_not_parent", { targetId: child.id, headers });
  } else {
    await audit("guardian_declined", { targetId: child.id, headers });
    if (slowly) {
      const erased = erasedAfterWithdrawal(new Date());
      await queueEmails([
        {
          kind: "guardian",
          email: permissionWithdrawnEmail(child.email, null, erased, appUrl()),
        },
      ]);
      return true;
    }
    // If this fails halfway, the next clean-up finds the answer and tries again.
    if (await claimForErasure(child.id)) await eraseAccount(child.id, "parent_declined");
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// Afterwards: what a parent who said yes can see and do.
// ---------------------------------------------------------------------------------------------

/** The children this address approved, for as long as their permission is needed. */
export async function childrenOf(email: string) {
  const approvals = await db().guardianRequest.findMany({
    where: {
      guardianEmail: normaliseEmail(email),
      closedAt: null,
      user: {
        onboardedAt: { not: null },
        // Not while it is being erased.
        OR: [{ deletionRequestedAt: null }, { deletionRequestedAt: { gt: ERASING } }],
      },
      OR: [
        { decision: "approved" },
        // "This is not my child", pressed by mistake: a week to say so.
        {
          decision: "not_parent",
          agreedTo: { not: null },
          decidedAt: { gt: new Date(Date.now() - WITHDRAWN_DAYS * DAY) },
        },
      ],
    },
    orderBy: { decidedAt: "asc" },
    select: {
      id: true,
      decision: true,
      decidedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          status: true,
          birthDate: true,
          onboardedAt: true,
          guardianWithdrawnAt: true,
          deletionRequestedAt: true,
          guardianRequests: { where: { decision: "approved" }, select: { id: true }, take: 1 },
        },
      },
    },
  });
  return approvals.filter(({ decision, user }) =>
    decision === "approved"
      ? user.guardianWithdrawnAt || (user.birthDate && needsGuardian(user.birthDate))
      : // Until someone else has answered.
        user.guardianRequests.length === 0 &&
        !user.guardianWithdrawnAt &&
        user.birthDate &&
        needsGuardian(user.birthDate),
  );
}

/** Name and teachers of the classes a child is in. Nothing about what happens in them. */
export async function classesForParent(childId: string) {
  const memberships = await db().classMember.findMany({
    where: { userId: childId, state: "active" },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      classroom: {
        select: {
          id: true,
          name: true,
          archivedAt: true,
          members: {
            where: { role: { in: ["owner", "coteacher"] }, state: "active" },
            orderBy: { createdAt: "asc" },
            select: { userId: true, user: { select: { name: true } } },
          },
        },
      },
    },
  });
  return memberships
    .filter((m) => !m.classroom.archivedAt)
    .map(({ classroom: c }) => ({
      id: c.id,
      name: c.name,
      teachers: c.members.filter((m) => m.userId !== childId).map((m) => m.user.name),
    }));
}

type Change = "withdraw" | "restore" | "not_mine" | "mine_after_all";

/**
 * Change a permission that was given. The account is locked and everything is looked up again
 * behind the lock, so two presses, or staff closing the page meanwhile, cannot mix.
 */
export async function changePermission(
  kind: Change,
  email: string,
  requestId: string,
  headers: Headers,
): Promise<"often" | void> {
  const known = (await childrenOf(email)).find((c) => c.id === requestId);
  if (!known) return;
  const child = known.user;
  // Each turn sends emails that go before everyone else's. Only giving it back has a limit, so
  // taking it away always works.
  const gives = kind === "restore" || kind === "mine_after_all";
  if (gives && !(await consume(`parent-gives:${child.id}`, RESTORES_PER_DAY, 86_400)))
    return "often";
  const now = new Date();
  const changed = await db().$transaction(async (tx) => {
    await lockUser(tx, child.id);
    const [request, user] = await Promise.all([
      tx.guardianRequest.findUnique({ where: { id: requestId } }),
      tx.user.findUnique({
        where: { id: child.id },
        select: { status: true, guardianWithdrawnAt: true, deletionRequestedAt: true },
      }),
    ]);
    if (!request || request.closedAt || !user) return null;
    if (user.deletionRequestedAt && user.deletionRequestedAt <= ERASING) return null;
    const approved = request.decision === "approved";
    const withdrawn = Boolean(user.guardianWithdrawnAt);
    // A pause by staff stays a pause, whatever a parent does.
    const setStatus = (from: string, to: string) =>
      tx.user.updateMany({ where: { id: child.id, status: from }, data: { status: to } });
    const back = () =>
      setStatus(
        "pending_guardian",
        restingStatus({ ...child, guardianWithdrawnAt: null, approvedByGuardian: true }),
      );
    switch (kind) {
      case "withdraw":
        if (!approved || withdrawn) return null;
        await tx.user.update({ where: { id: child.id }, data: { guardianWithdrawnAt: now } });
        await setStatus("active", "pending_guardian");
        await tx.session.deleteMany({ where: { userId: child.id } });
        return user;
      case "restore":
        if (!approved || !withdrawn) return null;
        await tx.user.update({ where: { id: child.id }, data: { guardianWithdrawnAt: null } });
        await back();
        return user;
      case "not_mine":
        // After taking permission back the account is on its way out: that is undone first.
        if (!approved || withdrawn) return null;
        await tx.guardianRequest.update({
          where: { id: requestId },
          data: { decision: "not_parent", decidedAt: now },
        });
        await setStatus("active", "pending_guardian");
        await tx.session.deleteMany({ where: { userId: child.id } });
        return user;
      case "mine_after_all":
        if (request.decision !== "not_parent" || !request.agreedTo || withdrawn) return null;
        if (
          (await tx.guardianRequest.count({
            where: { userId: child.id, decision: { in: ["approved", "declined"] } },
          })) > 0
        ) {
          return null;
        }
        await tx.guardianRequest.updateMany({
          where: { userId: child.id, decidedAt: null },
          data: { decidedAt: now, decision: "superseded" },
        });
        await tx.guardianRequest.update({
          where: { id: requestId },
          data: { decision: "approved", decidedAt: now },
        });
        await back();
        return user;
    }
  });
  if (!changed) return;

  const paused = changed.status === "suspended";
  const send = (email: Email) => queueEmails([{ kind: "guardian", email }]);
  if (kind === "withdraw") {
    await cutConnections(child.id);
    await audit("guardian_withdrew", { targetId: child.id, headers });
    const erased = erasedAfterWithdrawal(now);
    await send(permissionWithdrawnEmail(child.email, null, erased, appUrl()));
    await send(permissionWithdrawnEmail(normaliseEmail(email), child.name, erased, appUrl()));
  } else if (kind === "not_mine") {
    await cutConnections(child.id);
    await audit("guardian_not_parent", { targetId: child.id, headers });
    await send(askAgainEmail(child.email, unansweredUntil(child, now), appUrl()));
  } else {
    await audit("guardian_restored", { targetId: child.id, headers });
    // Someone paused by staff cannot use Connect yet, so they are not told that they can.
    if (!paused) await send(permissionRestoredEmail(child.email, `${appUrl()}/home`));
  }
}

/**
 * Staff put a parent aside: a child who is afraid of them, or the wrong person. It also stops an
 * erasure that parent started. Nobody uses the account until another parent or guardian says yes.
 */
export async function askAnotherParent(userId: string): Promise<boolean> {
  const now = new Date();
  const child = await db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { email: true, status: true, createdAt: true, deletionRequestedAt: true },
    });
    if (!user || (user.deletionRequestedAt && user.deletionRequestedAt <= ERASING)) return null;
    const aside = await tx.guardianRequest.updateMany({
      where: { userId, decision: { in: ["approved", "declined"] } },
      data: { decision: "replaced", decidedAt: now, closedAt: now },
    });
    if (aside.count === 0) return null;
    await tx.user.update({ where: { id: userId }, data: { guardianWithdrawnAt: null } });
    await tx.user.updateMany({
      where: { id: userId, status: "active" },
      data: { status: "pending_guardian" },
    });
    await tx.session.deleteMany({ where: { userId } });
    return user;
  });
  if (!child) return false;
  await cutConnections(userId);
  if (child.status !== "suspended") {
    await queueEmails([
      {
        kind: "guardian",
        email: askAgainEmail(child.email, unansweredUntil(child, now), appUrl()),
      },
    ]);
  }
  return true;
}
