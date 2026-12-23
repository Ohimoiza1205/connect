import "server-only";
import { createHmac } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { accountsEnv, serverEnv } from "@/lib/env";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { sendEmail, type Email } from "../mail";
import { errorText, log } from "../ops/log";
import { seal, unseal } from "../seal";
import {
  NEEDED_KINDS,
  classifyFailure,
  expiryOf,
  neededLimit,
  queueLimit,
  retryAt,
  type EmailKind,
} from "./rules";

const PURPOSE = "email-outbox";
const DAY = 86_400;
/** Someone sending holds an email this long. If they die, another picks it up afterwards. */
const LEASE_MS = 5 * 60_000;
/** As many as mail.ts keeps connections for, so none of them waits in line and outlives its lease. */
const BATCH = 3;
/** One run stops here and the next carries on, so runs never pile up. */
const RUN_MS = 45_000;

const secret = () => accountsEnv().BETTER_AUTH_SECRET;

export const addressHash = (email: string) =>
  createHmac("sha256", secret())
    .update(`email:${normaliseEmail(email)}`)
    .digest("hex");

export type Queued = {
  kind: EmailKind;
  email: Email;
  /** The same key is only ever queued once, so the code that queues can safely run twice. */
  dedupeKey?: string;
  /** What it is about, such as a meeting: replaces an older email on it that is still waiting. */
  about?: string;
};

/**
 * How many emails went out in the last 24 hours, codes included. Counted from what was really sent,
 * so an outage uses nothing up, and over the last 24 hours, as mail providers do.
 */
async function sentToday(): Promise<number> {
  return db().emailJob.count({
    where: { state: "sent", finishedAt: { gte: new Date(Date.now() - DAY * 1000) } },
  });
}

/**
 * Hand email over to be sent. It is saved first, so it survives a restart and a mail server that is
 * down, and is sent a moment later without anyone waiting for it.
 */
export async function queueEmails(items: Queued[]): Promise<void> {
  if (items.length === 0) return;
  const now = new Date();
  const topicOf = (i: Queued) => (i.about ? `${i.about}:${addressHash(i.email.to)}` : null);
  const topics = items.map(topicOf).filter((t): t is string => t !== null);
  if (topics.length > 0) {
    await db().emailJob.deleteMany({ where: { state: "queued", topic: { in: topics } } });
  }
  await db().emailJob.createMany({
    data: items.map((i) => ({
      kind: i.kind,
      payload: seal(JSON.stringify(i.email), secret(), PURPOSE),
      toHash: addressHash(i.email.to),
      dedupeKey: i.dedupeKey ?? null,
      topic: topicOf(i),
      createdAt: now,
      nextAt: now,
      expiresAt: expiryOf(i.kind, now),
    })),
    skipDuplicates: true,
  });
  kick();
}

/**
 * Send now and wait for it: only for sign-in codes, which are useless later. The code itself is
 * never stored here. What is kept is that one was sent, or that it failed.
 */
export async function sendNow(kind: "sign_in_code" | "staff_code", email: Email): Promise<void> {
  const now = new Date();
  const record = { kind, toHash: addressHash(email.to), expiresAt: now, attempts: 1 };
  try {
    await sendEmail(email);
  } catch (error) {
    const f = classifyFailure(error);
    const { reason } = f;
    const state = f.kind === "address" ? "refused" : "failed";
    await db()
      .emailJob.create({
        data: { ...record, state, finishedAt: new Date(), error: reason },
      })
      .catch(() => undefined);
    log("error", "email_failed", { kind, reason });
    throw new Error("email_failed");
  }
  await db()
    .emailJob.create({ data: { ...record, state: "sent", finishedAt: new Date() } })
    .catch((error: unknown) => log("warn", "email_record_failed", { error: errorText(error) }));
}

type Claimed = { id: string; kind: string; payload: string | null; attempts: number };

/** Take the next few that are due. SKIP LOCKED: two senders never take the same one. */
async function claim(most: number, onlyNeeded: boolean): Promise<Claimed[]> {
  return db().$queryRaw<Claimed[]>(Prisma.sql`
    UPDATE "email_job" SET
      "attempts" = "attempts" + 1,
      "nextAt" = now() AT TIME ZONE 'UTC' + ${LEASE_MS / 1000} * interval '1 second'
    WHERE "id" IN (
      SELECT "id" FROM "email_job"
      WHERE "state" = 'queued'
        AND "nextAt" <= now() AT TIME ZONE 'UTC'
        AND "expiresAt" > now() AT TIME ZONE 'UTC'
        ${onlyNeeded ? Prisma.sql`AND "kind" IN (${Prisma.join([...NEEDED_KINDS])})` : Prisma.empty}
      ORDER BY
        CASE WHEN "kind" IN ('ops_alert', 'guardian', 'meeting_reminder') THEN 0 ELSE 1 END,
        "nextAt"
      LIMIT ${most}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING "id", "kind", "payload", "attempts"`);
}

/** Sends what is due. Safe to run in several places at once. */
export async function drainEmails(): Promise<{ sent: number; failed: number; waiting: number }> {
  const prisma = db();
  const stopAt = Date.now() + RUN_MS;
  const daily = serverEnv().EMAIL_DAILY_LIMIT;
  let sent = 0;
  let failed = 0;
  let blocked = false;

  const finish = (id: string, state: "sent" | "refused" | "failed", error: string | null) =>
    prisma.emailJob.updateMany({
      where: { id, state: "queued" },
      data: { state, payload: null, finishedAt: new Date(), error },
    });

  while (!blocked && Date.now() < stopAt) {
    // Checked before taking any: at the limit, email waits untouched and without using up a try.
    const sentNow = daily ? await sentToday() : 0;
    const onlyNeeded = daily !== undefined && sentNow >= queueLimit(daily);
    const room = daily ? (onlyNeeded ? neededLimit : queueLimit)(daily) - sentNow : BATCH;
    const batch = room > 0 ? await claim(Math.min(BATCH, room), onlyNeeded) : [];
    if (batch.length === 0 && onlyNeeded) {
      const held = await prisma.emailJob.count({ where: { state: "queued" } });
      if (held > 0) log("warn", "email_daily_limit", { waiting: held });
      break;
    }
    if (batch.length === 0) break;
    await Promise.all(
      batch.map(async (job) => {
        const later = (reason: string) =>
          prisma.emailJob.updateMany({
            where: { id: job.id, state: "queued" },
            data: { nextAt: retryAt(job.attempts, new Date()), error: reason },
          });
        let email: Email;
        try {
          email = JSON.parse(unseal(job.payload ?? "", secret(), PURPOSE)) as Email;
        } catch {
          // The server secret changed since it was queued: it can never be read again.
          failed++;
          await finish(job.id, "failed", "unreadable");
          return;
        }
        try {
          await sendEmail(email, { id: job.id });
        } catch (error) {
          const f = classifyFailure(error, job.attempts);
          log("warn", "email_failed", { kind: job.kind, reason: f.reason, attempts: job.attempts });
          if (f.kind === "address" || f.kind === "give_up") {
            failed++;
            await finish(job.id, f.kind === "address" ? "refused" : "failed", f.reason);
          } else {
            if (f.kind === "server") blocked = true;
            await later(f.reason);
          }
          return;
        }
        sent++;
        await finish(job.id, "sent", null);
      }),
    );
  }

  const expired = await prisma.emailJob.updateMany({
    where: { state: "queued", expiresAt: { lte: new Date() } },
    data: { state: "failed", payload: null, finishedAt: new Date(), error: "too late" },
  });
  if (expired.count > 0) log("warn", "email_expired", { count: expired.count });
  const waiting = await prisma.emailJob.count({ where: { state: "queued" } });
  return { sent, failed: failed + expired.count, waiting };
}

let running: Promise<unknown> | null = null;
let again = false;

/** Start sending in this process without waiting for it. The minute job picks up what is left. */
function kick(): void {
  if (running) {
    again = true;
    return;
  }
  running = drainEmails()
    .catch((error: unknown) => log("error", "email_drain_failed", { error: errorText(error) }))
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        kick();
      }
    });
}

/** Waiting email for an account that is gone is not sent any more, and its records go too. */
export async function forgetAddress(email: string): Promise<void> {
  await db().emailJob.deleteMany({ where: { toHash: addressHash(email) } });
}

export type EmailState = {
  waiting: number;
  /** Minutes the longest-waiting email has been due. */
  behindMin: number;
  failed24h: number;
  sent24h: number;
  /** The newest attempts all failed. */
  failing: boolean;
  /** Why the newest failed one did, from codes only. */
  lastError: string | null;
};

export async function emailState(now = new Date()): Promise<EmailState> {
  const prisma = db();
  const day = new Date(now.getTime() - DAY * 1000);
  const [waiting, oldest, counts, recent, stuck, lastFailed] = await Promise.all([
    prisma.emailJob.count({ where: { state: "queued" } }),
    prisma.emailJob.findFirst({
      where: { state: "queued" },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.emailJob.groupBy({
      by: ["state"],
      where: { finishedAt: { gte: day } },
      _count: { _all: true },
    }),
    prisma.emailJob.findMany({
      where: {
        finishedAt: { gte: new Date(now.getTime() - 3_600_000) },
        // A mistyped address or a late reminder says nothing about whether email works.
        OR: [{ state: "sent" }, { state: "failed", NOT: { error: "too late" } }],
      },
      orderBy: { finishedAt: "desc" },
      take: 3,
      select: { state: true },
    }),
    prisma.emailJob.count({
      where: { state: "queued", attempts: { gte: 2 }, error: { not: null } },
    }),
    prisma.emailJob.findFirst({
      where: {
        state: { in: ["failed", "queued"] },
        error: { not: null },
        NOT: { error: "too late" },
      },
      orderBy: { nextAt: "desc" },
      select: { error: true },
    }),
  ]);
  const of = (s: string) => counts.find((c) => c.state === s)?._count._all ?? 0;
  return {
    waiting,
    behindMin: oldest ? Math.floor((now.getTime() - oldest.createdAt.getTime()) / 60_000) : 0,
    lastError: lastFailed?.error ?? null,
    failed24h: of("failed") + of("refused"),
    sent24h: of("sent"),
    failing:
      (recent.length >= 2 && recent.every((r) => r.state === "failed")) ||
      (stuck > 0 && !recent.some((r) => r.state === "sent")),
  };
}
