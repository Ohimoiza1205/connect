import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { serverEnv } from "@/lib/env";
import { WITHDRAWN_DAYS } from "./account";
import { cutConnections } from "./account-state";
import { notifyNewSignup } from "./admin/notify";
import { needsGuardian, restingStatus } from "./age";
import { audit } from "./audit";
import { policyFingerprint, SIGNUP_POLICIES } from "./consent";
import { normaliseEmail, randomToken, sameMailbox, sha256 } from "./crypto";
import { db } from "./db";
import { queueEmails } from "./email/outbox";
import {
  guardianApprovedEmail,
  guardianConfirmedEmail,
  guardianRequestEmail,
  permissionRestoredEmail,
  permissionWithdrawnEmail,
} from "./mail";
import { eraseAccount } from "./privacy/deletion";
import { consume, networkKey } from "./rate";

/**
 * A parent's or guardian's permission for a 12-year-old (D-012, D-065): asking for it, answering,
 * and taking it back. Every answer first locks the child's account, so two answers that arrive
 * together are taken one after the other and the second finds nothing left to answer.
 */

const DAY = 24 * 60 * 60 * 1000;
const REQUEST_DAYS = 7;

const appUrl = () => serverEnv().APP_URL.replace(/\/$/, "");
export const erasedAfterWithdrawal = (at: Date) => new Date(at.getTime() + WITHDRAWN_DAYS * DAY);

type Tx = Prisma.TransactionClient;
const lock = (tx: Tx, userId: string) =>
  tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;

const REQUEST_CHILD = {
  id: true,
  name: true,
  email: true,
  status: true,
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
  const { status, guardianWithdrawnAt } = request.user;
  if (guardianWithdrawnAt || (status !== "pending_guardian" && status !== "suspended")) return null;
  return request;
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
    where: { userId: child.id, decision: "not_parent" },
    select: { guardianEmail: true },
  });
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
    !(await consume(`guardian:to:${sha256(email)}`, 6, 86_400)) ||
    !(await consume(`guardian:net:${networkKey(ip)}`, 80, 86_400))
  ) {
    return { ok: false, error: "Too many requests were sent today. Please try again tomorrow." };
  }
  const token = randomToken();
  const asked = await prisma.$transaction(async (tx) => {
    await lock(tx, child.id);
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
  const taken = await db().$transaction(async (tx) => {
    await lock(tx, child.id);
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
    // If this fails halfway, the next clean-up finds the answer and tries again.
    await eraseAccount(child.id, "parent_declined");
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
      decision: "approved",
      closedAt: null,
      user: { onboardedAt: { not: null } },
    },
    orderBy: { decidedAt: "asc" },
    select: {
      id: true,
      decidedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          birthDate: true,
          onboardedAt: true,
          guardianWithdrawnAt: true,
          deletionRequestedAt: true,
        },
      },
    },
  });
  return approvals.filter(
    ({ user }) => user.guardianWithdrawnAt || (user.birthDate && needsGuardian(user.birthDate)),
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

async function childFor(email: string, requestId: string) {
  return (await childrenOf(email)).find((c) => c.id === requestId) ?? null;
}

/** Take permission back: the child is out at once, and erased a week later unless it is undone. */
export async function withdrawPermission(email: string, requestId: string, headers: Headers) {
  const child = (await childFor(email, requestId))?.user;
  if (!child) return false;
  const at = new Date();
  const [changed] = await db().$transaction([
    db().user.updateMany({
      where: { id: child.id, guardianWithdrawnAt: null },
      data: { guardianWithdrawnAt: at },
    }),
    // A pause by staff stays a pause.
    db().user.updateMany({
      where: { id: child.id, status: "active" },
      data: { status: "pending_guardian" },
    }),
    db().session.deleteMany({ where: { userId: child.id } }),
  ]);
  if (changed.count !== 1) return true; // already taken back, in another tab
  await cutConnections(child.id);
  await audit("guardian_withdrew", { targetId: child.id, headers });
  await queueEmails([
    {
      kind: "guardian",
      email: permissionWithdrawnEmail(child.email, null, erasedAfterWithdrawal(at), appUrl()),
    },
    {
      kind: "guardian",
      email: permissionWithdrawnEmail(
        normaliseEmail(email),
        child.name,
        erasedAfterWithdrawal(at),
        appUrl(),
      ),
    },
  ]);
  return true;
}

export async function restorePermission(email: string, requestId: string, headers: Headers) {
  const child = (await childFor(email, requestId))?.user;
  if (!child?.guardianWithdrawnAt) return Boolean(child);
  const restored = await db().$transaction(async (tx) => {
    await lock(tx, child.id);
    const back = await tx.user.updateMany({
      where: { id: child.id, guardianWithdrawnAt: { not: null } },
      data: { guardianWithdrawnAt: null },
    });
    await tx.user.updateMany({
      where: { id: child.id, status: "pending_guardian" },
      data: {
        status: restingStatus({ ...child, guardianWithdrawnAt: null, approvedByGuardian: true }),
      },
    });
    return back.count === 1;
  });
  if (!restored) return true;
  await audit("guardian_restored", { targetId: child.id, headers });
  await queueEmails([
    { kind: "guardian", email: permissionRestoredEmail(child.email, `${appUrl()}/home`) },
  ]);
  return true;
}

/** An approval given by mistake for somebody else's child. The child can ask someone else. */
export async function notMyChild(email: string, requestId: string, headers: Headers) {
  const child = (await childFor(email, requestId))?.user;
  // After taking permission back the account is on its way out: that is undone first.
  if (!child || child.guardianWithdrawnAt) return false;
  const changed = await db().$transaction(async (tx) => {
    await lock(tx, child.id);
    const taken = await tx.guardianRequest.updateMany({
      where: { id: requestId, decision: "approved", closedAt: null },
      data: { decision: "not_parent", decidedAt: new Date() },
    });
    if (taken.count !== 1) return false;
    await tx.user.updateMany({
      where: { id: child.id, status: "active" },
      data: { status: "pending_guardian" },
    });
    await tx.session.deleteMany({ where: { userId: child.id } });
    return true;
  });
  if (!changed) return false;
  await cutConnections(child.id);
  await audit("guardian_not_parent", { targetId: child.id, headers });
  return true;
}
