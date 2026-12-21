import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { USER_DETAIL_FIELDS, USER_LIST_FIELDS } from "./fields";

export { USER_DETAIL_FIELDS, USER_LIST_FIELDS };

/**
 * Every read the admin console makes of people's data goes through this file, with explicit
 * field lists. Account metadata only: no meeting, message, board, file or submission content
 * (ADM-AC-07). src/server/admin/content-boundary.test.ts checks this.
 */
export const USER_STATUSES = ["active", "pending_guardian", "suspended"] as const;
const PAGE = 50;

export async function listUsers(opts: { q?: string; status?: string; page?: number }) {
  const q = opts.q?.trim();
  const where: Prisma.UserWhereInput = {
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { id: q },
          ],
        }
      : {}),
    ...(opts.status === "pending_deletion"
      ? { deletionRequestedAt: { not: null } }
      : opts.status && (USER_STATUSES as readonly string[]).includes(opts.status)
        ? { status: opts.status }
        : {}),
  };
  const page = Math.max(1, opts.page ?? 1);
  const [rows, total] = await Promise.all([
    db().user.findMany({
      where,
      select: USER_LIST_FIELDS,
      orderBy: { createdAt: "desc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
    }),
    db().user.count({ where }),
  ]);
  // Last sign-in comes from the security log, not from session rows that get cleaned up.
  const last = await db().auditEvent.groupBy({
    by: ["actorId"],
    where: { action: "signed_in", actorKind: "user", actorId: { in: rows.map((r) => r.id) } },
    _max: { createdAt: true },
  });
  const lastSignIn = new Map(last.map((l) => [l.actorId, l._max?.createdAt ?? null]));
  return {
    rows: rows.map((r) => ({ ...r, lastSignIn: lastSignIn.get(r.id) ?? null })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
  };
}

export function getUserDetail(id: string) {
  return db().user.findUnique({ where: { id }, select: USER_DETAIL_FIELDS });
}

/** Account events for one person (their own and staff actions on them). */
export function userHistory(id: string) {
  return db().auditEvent.findMany({
    where: { OR: [{ actorId: id, actorKind: "user" }, { targetId: id }] },
    select: { id: true, action: true, actorKind: true, reason: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

const DAY = 24 * 60 * 60 * 1000;

/** Overview numbers (ADM 3.1). All real counts from the database. */
export async function overview(now = new Date()) {
  const since = (days: number) => new Date(now.getTime() - days * DAY);
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const distinctSignedIn = async (from: Date) =>
    (
      await db().auditEvent.groupBy({
        by: ["actorId"],
        where: { action: "signed_in", actorKind: "user", createdAt: { gte: from } },
      })
    ).length;
  const [total, today, week, month, active1, active30, pendingGuardian, suspended, deletion] =
    await Promise.all([
      db().user.count(),
      db().user.count({ where: { createdAt: { gte: startOfToday } } }),
      db().user.count({ where: { createdAt: { gte: since(7) } } }),
      db().user.count({ where: { createdAt: { gte: since(30) } } }),
      distinctSignedIn(since(1)),
      distinctSignedIn(since(30)),
      db().user.count({ where: { status: "pending_guardian" } }),
      db().user.count({ where: { status: "suspended" } }),
      db().user.count({ where: { deletionRequestedAt: { not: null } } }),
    ]);
  return { total, today, week, month, active1, active30, pendingGuardian, suspended, deletion };
}

/** Sign-up analytics (ADM 3.3): per day for 30 days, method, verification and onboarding. */
export async function signupAnalytics(now = new Date(), days = 30) {
  const from = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * DAY,
  );
  const [created, total, verified, onboarded, google, firstUse] = await Promise.all([
    db().user.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
    db().user.count(),
    db().user.count({ where: { emailVerified: true } }),
    db().user.count({ where: { onboardedAt: { not: null } } }),
    db().user.count({ where: { accounts: { some: { providerId: "google" } } } }),
    // First use (ADM 3.3): hosted a meeting, is in a class, or made a board.
    db().user.count({
      where: {
        OR: [
          { hostedMeetings: { some: {} } },
          { classMemberships: { some: { state: "active" } } },
          { boards: { some: {} } },
        ],
      },
    }),
  ]);
  const perDay = Array.from({ length: days }, (_, i) => {
    const day = new Date(from.getTime() + i * DAY);
    return { day: day.toISOString().slice(0, 10), count: 0 };
  });
  for (const { createdAt } of created) {
    const index = Math.floor((createdAt.getTime() - from.getTime()) / DAY);
    if (perDay[index]) perDay[index].count += 1;
  }
  return { perDay, total, verified, onboarded, google, email: total - google, firstUse };
}

export type AuditFilter = { action?: string; actorKind?: string; target?: string };

export function auditWhere(f: AuditFilter): Prisma.AuditEventWhereInput {
  return {
    ...(f.action ? { action: f.action } : {}),
    ...(f.actorKind ? { actorKind: f.actorKind } : {}),
    ...(f.target ? { OR: [{ targetId: f.target }, { actorId: f.target }] } : {}),
  };
}

export const AUDIT_FIELDS = {
  id: true,
  action: true,
  actorKind: true,
  actorId: true,
  targetId: true,
  reason: true,
  ipPrefix: true,
  createdAt: true,
} as const satisfies Prisma.AuditEventSelect;

export function listAudit(f: AuditFilter, take = 100) {
  return db().auditEvent.findMany({
    where: auditWhere(f),
    select: AUDIT_FIELDS,
    orderBy: { createdAt: "desc" },
    take,
  });
}

/** Staff security events (ADM 3.10). */
export async function securitySummary(now = new Date()) {
  const since = new Date(now.getTime() - 7 * DAY);
  const [failed, staffSignIns, denied, recent, sessions] = await Promise.all([
    db().auditEvent.count({ where: { action: "staff_sign_in_failed", createdAt: { gte: since } } }),
    db().auditEvent.count({ where: { action: "staff_signed_in", createdAt: { gte: since } } }),
    db().auditEvent.count({ where: { action: "admin_access_denied", createdAt: { gte: since } } }),
    db().auditEvent.findMany({
      where: {
        action: { in: ["staff_sign_in_failed", "admin_access_denied", "staff_signed_in"] },
      },
      select: AUDIT_FIELDS,
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db().staffSession.findMany({
      where: { expiresAt: { gt: now } },
      select: {
        id: true,
        createdAt: true,
        lastSeenAt: true,
        ipPrefix: true,
        userAgent: true,
        staff: { select: { name: true, role: true } },
      },
      orderBy: { lastSeenAt: "desc" },
    }),
  ]);
  return { failed, staffSignIns, denied, recent, sessions };
}

/** Policy acceptance counts by policy and version, and pending deletions (ADM 3.16). */
export async function legalSummary() {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const [acceptances, deletions, guardians, exports, erased] = await Promise.all([
    db().policyAcceptance.groupBy({ by: ["policy", "version"], _count: { _all: true } }),
    db().user.findMany({
      where: { deletionRequestedAt: { not: null } },
      select: { id: true, name: true, deletionRequestedAt: true },
      orderBy: { deletionRequestedAt: "asc" },
    }),
    db().guardianRequest.count({ where: { decidedAt: null, expiresAt: { gt: new Date() } } }),
    db().auditEvent.count({ where: { action: "data_exported", createdAt: { gte: since } } }),
    db().auditEvent.count({ where: { action: "account_erased", createdAt: { gte: since } } }),
  ]);
  return { acceptances, deletions, guardians, exports, erased };
}

/** Names for ids shown in the audit log, so entries read as people, not ids. */
export async function namesFor(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((i): i is string => Boolean(i)))];
  const [users, staff] = await Promise.all([
    db().user.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } }),
    db().staffMember.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } }),
  ]);
  return new Map([...users, ...staff].map((p) => [p.id, p.name]));
}
