import "server-only";
import { auditFirst, type AuditAction } from "../audit";
import { db } from "../db";
import { queueEmails } from "../email/outbox";
import { feedbackAnswerEmail } from "../mail";

const PAGE = 25;
type By = { staffId: string; headers: Headers };
type Result = { message: string } | { error: string };

/** What people wrote with "Send feedback": the oldest open ones first, or the newest settled ones. */
export async function listFeedback(done: boolean, asked: number) {
  const where = done ? { closedAt: { not: null } } : { closedAt: null };
  const pages = Math.max(1, Math.ceil((await db().feedback.count({ where })) / PAGE));
  const page = Math.min(Math.max(1, Math.trunc(asked) || 1), pages);
  const rows = await db().feedback.findMany({
    where,
    orderBy: [done ? { closedAt: "desc" } : { createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE,
    take: PAGE,
    include: { user: { select: { id: true, name: true, email: true, isMinor: true } } },
  });
  return { rows, page, pages };
}

export async function feedbackWaiting() {
  const { _count, _min } = await db().feedback.aggregate({
    where: { closedAt: null },
    _count: { _all: true },
    _min: { createdAt: true },
  });
  return { count: _count._all, oldest: _min.createdAt };
}

const log = (action: AuditAction, id: string, userId: string | null, by: By) =>
  auditFirst(action, {
    actorKind: "staff",
    actorId: by.staffId,
    targetId: userId ?? id,
    headers: by.headers,
  });

/** Send the answer by email and settle it. Two people answering at once send one answer. */
export async function answerFeedback(id: string, answer: string, by: By): Promise<Result> {
  const row = await db().feedback.findUnique({
    where: { id },
    select: { text: true, closedAt: true, user: { select: { id: true, name: true, email: true } } },
  });
  if (!row || row.closedAt) return { error: "Someone settled this just now. Look again." };
  if (!row.user)
    return { error: "This came from someone without an account, so nobody to answer." };
  await log("admin_answered_feedback", id, row.user.id, by);
  const mine = await db().feedback.updateMany({
    where: { id, closedAt: null },
    data: { closedAt: new Date(), closedById: by.staffId, answer },
  });
  if (mine.count === 0) return { error: "Someone settled this just now. Look again." };
  await queueEmails([
    { kind: "feedback_answer", email: feedbackAnswerEmail(row.user.email, answer, row.text) },
  ]);
  return { message: `Your answer to ${row.user.name} is on its way.` };
}

async function settle(id: string, close: boolean, by: By): Promise<Result> {
  const row = await db().feedback.findUnique({ where: { id }, select: { userId: true } });
  if (!row) return { error: "This is not here any more." };
  await log(close ? "admin_closed_feedback" : "admin_reopened_feedback", id, row.userId, by);
  await db().feedback.updateMany({
    where: { id, closedAt: close ? null : { not: null } },
    data: close
      ? { closedAt: new Date(), closedById: by.staffId }
      : { closedAt: null, closedById: null },
  });
  return { message: close ? "Moved to Done." : "It is open again." };
}

export const closeFeedback = (id: string, by: By) => settle(id, true, by);
export const reopenFeedback = (id: string, by: By) => settle(id, false, by);
