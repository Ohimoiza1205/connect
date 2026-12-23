import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { cutConnections, reactivateUser, suspendUser } from "../account-state";
import { auditFirst } from "../audit";
import { db } from "../db";
import { tellAccount } from "../email/account-notice";

const PERSON = {
  id: true,
  name: true,
  status: true,
  isMinor: true,
  createdAt: true,
  deletionRequestedAt: true,
} as const;

type Reports = Awaited<ReturnType<typeof loadReports>>;
export type ReportCase = {
  /** The person reported, or null when that account has been erased. */
  person: Reports[number]["target"];
  reports: Reports;
  /** A child sent one of these, or it is about someone's safety: read first. */
  first: boolean;
  /** Set when everything here was decided a moment ago. */
  decided: { outcome: string; note: string | null; at: Date } | null;
  /** What was decided about this person before. */
  earlier: { paused: number; noAction: number };
};

function loadReports(
  where: Prisma.UserReportWhereInput,
  newestFirst: boolean,
  take: number,
  skip = 0,
) {
  return db().userReport.findMany({
    where,
    orderBy: newestFirst ? { closedAt: "desc" } : { createdAt: "asc" },
    take,
    skip,
    include: { reporter: { select: PERSON }, target: { select: PERSON } },
  });
}

/** How long a decided case stays in its place on the page, so the result can be read and taken back. */
const SETTLED_MIN = 30;

/** A child sent it, or it is about someone's safety. */
export const URGENT: Prisma.UserReportWhereInput = {
  // A guest may be a child: nobody asked their age.
  OR: [{ reason: "safety" }, { reporter: { isMinor: true } }, { reporterGuest: { not: null } }],
};
const LIMIT = 300;

/** Urgent ones are loaded on their own, so a flood of other reports can never push them out. */
async function loadCases(settled: boolean): Promise<Reports> {
  const [urgent, rest, done] = await Promise.all([
    loadReports({ status: "open", ...URGENT }, false, LIMIT),
    loadReports({ status: "open", NOT: URGENT }, false, LIMIT),
    settled
      ? loadReports(
          { status: "closed", closedAt: { gte: new Date(Date.now() - SETTLED_MIN * 60_000) } },
          true,
          100,
        )
      : [],
  ]);
  return [...urgent, ...rest, ...done].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
}

/**
 * Open reports as cases: everything about one person together, so it is read and decided once.
 * Cases with a child or a safety concern come first, then the ones waiting longest (COM-05).
 */
export async function openCases(opts: { settled?: boolean } = {}): Promise<ReportCase[]> {
  const rows = await loadCases(opts.settled ?? false);
  const groups = new Map<string, Reports>();
  for (const r of rows) {
    // A new report after a decision is a new case, not part of the decided one.
    // Two decisions about one person stay two, each with its own answer.
    const key = `${r.targetId ?? `gone:${r.id}`}:${r.status}:${r.closedAt?.getTime() ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const before = await db().userReport.groupBy({
    by: ["targetId", "outcome"],
    where: {
      status: "closed",
      id: { notIn: rows.map((r) => r.id) },
      targetId: { in: rows.map((r) => r.targetId).filter((t): t is string => t !== null) },
    },
    _count: { _all: true },
  });
  const count = (target: string | null, outcome: string) =>
    before.find((b) => b.targetId === target && b.outcome === outcome)?._count._all ?? 0;
  return [...groups.values()]
    .map((reports) => {
      const person = reports[0]!.target;
      return {
        person,
        reports,
        decided:
          reports[0]!.status === "closed"
            ? {
                outcome: reports[0]!.outcome ?? "no_action",
                note: reports[0]!.note,
                at: reports[0]!.closedAt!,
              }
            : null,
        first: reports.some((r) => r.reason === "safety" || r.reporter?.isMinor || r.reporterGuest),
        earlier: {
          paused:
            count(person?.id ?? null, OUTCOME.pause) + count(person?.id ?? null, OUTCOME.keep),
          noAction:
            count(person?.id ?? null, OUTCOME.no_action) +
            count(person?.id ?? null, OUTCOME.let_in),
        },
      };
    })
    .sort((a, b) => Number(b.first) - Number(a.first));
}

const CLOSED_PAGE = 50;

export async function closedReports(asked: number) {
  const where = { status: "closed" };
  const pages = Math.max(1, Math.ceil((await db().userReport.count({ where })) / CLOSED_PAGE));
  const page = Math.min(Math.max(1, Math.trunc(asked) || 1), pages);
  const reports = await loadReports(where, true, CLOSED_PAGE, (page - 1) * CLOSED_PAGE);
  return { reports, page, pages };
}

/** How often one person was reported, for their account page. */
export async function reportsAbout(userId: string) {
  const rows = await db().userReport.groupBy({
    by: ["status"],
    where: { targetId: userId },
    _count: { _all: true },
  });
  const n = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  return { open: n("open"), closed: n("closed") };
}

/** For Today: how many people have open reports, and the most pressing one. */
export async function reportQueue() {
  const cases = await openCases();
  return {
    cases: cases.length,
    first: cases.filter((c) => c.first).length,
    oldest: cases.reduce<Date | null>((min, c) => {
      const at = c.reports[0]!.createdAt;
      return !min || at < min ? at : min;
    }, null),
  };
}

export type Decision = "pause" | "no_action" | "let_in";

/** What was decided, as kept with the reports. */
const OUTCOME = {
  pause: "paused",
  /** Already paused by an earlier decision, and staying so. */
  keep: "kept_paused",
  let_in: "let_in",
  no_action: "no_action",
} as const;

/** Pause someone, or make sure that nothing of theirs is still connected. True when it was new. */
async function pauseThem(userId: string, note: string, staffId: string, headers: Headers) {
  await auditFirst("admin_suspended_user", {
    actorKind: "staff",
    actorId: staffId,
    targetId: userId,
    reason: note,
    headers,
  });
  const isNew = await suspendUser(userId);
  if (isNew) await tellAccount(userId, "paused");
  else await cutConnections(userId);
  return isNew;
}

/** End someone's pause. Null when they were not paused. */
async function letIn(userId: string, note: string, staffId: string, headers: Headers) {
  const user = await db().user.findUnique({ where: { id: userId }, select: { status: true } });
  if (user?.status !== "suspended") return null;
  await auditFirst("admin_reactivated_user", {
    actorKind: "staff",
    actorId: staffId,
    targetId: userId,
    reason: note,
    headers,
  });
  const status = await reactivateUser(userId);
  if (status) await tellAccount(userId, "resumed");
  return status;
}

export async function decideReports(
  input: { ids: string[]; decision: Decision; note: string; staffId: string },
  headers: Headers,
): Promise<{ ok: true } | { error: string }> {
  const prisma = db();
  const pause = input.decision === "pause";
  const open = await prisma.userReport.findMany({
    where: { id: { in: input.ids }, status: "open" },
    select: { id: true, targetId: true },
  });
  const targets = new Set(open.map((r) => r.targetId));
  if (open.length === 0) return { error: "These reports were already decided." };
  if (targets.size > 1) return { error: "Please decide about one person at a time." };
  const target = open[0]!.targetId;
  if (pause && !target) return { error: "That account no longer exists." };

  // Written down before anything changes, for the person it is about.
  await auditFirst("admin_decided_reports", {
    actorKind: "staff",
    actorId: input.staffId,
    targetId: target,
    reason: input.note,
    headers,
    meta: { reports: open.length, outcome: OUTCOME[input.decision] },
  });
  let outcome: string = OUTCOME[input.decision];
  if (pause && target && !(await pauseThem(target, input.note, input.staffId, headers))) {
    outcome = OUTCOME.keep;
  }
  if (input.decision === "let_in") {
    const status = target && (await letIn(target, input.note, input.staffId, headers));
    if (!status) outcome = OUTCOME.no_action;
  }
  await prisma.userReport.updateMany({
    where: { id: { in: open.map((r) => r.id) }, status: "open" },
    data: {
      status: "closed",
      closedAt: new Date(),
      closedById: input.staffId,
      outcome,
      note: input.note,
    },
  });
  // The page shows the decision where the form was, so there is nothing more to say.
  return { ok: true };
}

/**
 * Open reports again after a wrong decision, and undo what it did to the account when asked to. What
 * was decided stays in the audit log.
 */
export async function reopenReports(
  ids: string[],
  staffId: string,
  headers: Headers,
  opts: { undo: boolean },
): Promise<{ reopened: number; account: string } | { error: string }> {
  const prisma = db();
  const closed = await prisma.userReport.findMany({
    where: { id: { in: ids }, status: "closed" },
    select: { id: true, targetId: true, outcome: true, closedAt: true },
  });
  if (closed.length === 0) return { error: "Already open." };
  // As when deciding: one person at a time.
  if (new Set(closed.map((r) => r.targetId)).size > 1) {
    return { error: "Please take back decisions about one person at a time." };
  }
  const { targetId: target, outcome, closedAt } = closed[0]!;
  if (opts.undo && outcome === OUTCOME.pause && target) {
    const later = await prisma.userReport.count({
      where: {
        targetId: target,
        status: "closed",
        outcome: { in: [OUTCOME.pause, OUTCOME.keep] },
        closedAt: { gt: closedAt ?? undefined },
      },
    });
    if (later > 0) {
      return {
        error:
          "You later decided to keep them paused because of another report. Take that one back first, or end the pause on their account page.",
      };
    }
  }
  await auditFirst("admin_reopened_reports", {
    actorKind: "staff",
    actorId: staffId,
    targetId: target,
    headers,
    meta: { reports: closed.length },
  });
  await prisma.userReport.updateMany({
    where: { id: { in: closed.map((r) => r.id) }, status: "closed" },
    data: { status: "open", closedAt: null, closedById: null, outcome: null, note: null },
  });
  let account = "";
  if (opts.undo && target) {
    const note = "Took back a decision about reports.";
    if (outcome === OUTCOME.pause) {
      const status = await letIn(target, note, staffId, headers);
      if (status === "active") account = "The account is not paused any more.";
      if (status === "pending_guardian") {
        account = "The pause has ended. A parent still has to approve this account.";
      }
    } else if (outcome === OUTCOME.let_in && (await pauseThem(target, note, staffId, headers))) {
      account = "The account is paused again.";
    }
  }
  return { reopened: closed.length, account };
}
