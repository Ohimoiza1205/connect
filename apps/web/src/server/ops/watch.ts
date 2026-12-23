import "server-only";
import { collabEnv } from "@/lib/env";
import { roomService } from "../calls/media";
import { db } from "../db";
import { BROWSER } from "./errors";
import { HOURS, watchLines, type Line } from "./watch-rules";

/**
 * The alerts job is what looks at video calls, whiteboards, email and backups, every 5 minutes. Not
 * the every-minute tick: that can be fine while nothing is being checked. Two missed runs is late.
 */
const CHECK_LATE_MIN = 12;

/** The picture for Today, and when Connect last checked itself. */
export async function lastDay(now = new Date()): Promise<{
  lines: Line[];
  lastCheck: Date | null;
  /** The checks have stopped: nothing on the page can be trusted to be current. */
  blind: boolean;
}> {
  const prisma = db();
  const since = new Date(now.getTime() - HOURS * 3_600_000);
  const [ticks, alerts, errors] = await Promise.all([
    prisma.jobRun.findMany({
      where: { name: "alerts", startedAt: { gte: since } },
      select: { startedAt: true, ok: true },
      orderBy: { startedAt: "asc" },
    }),
    prisma.opsAlert.findMany({
      where: {
        firstAt: { lte: now },
        OR: [{ resolvedAt: null }, { resolvedAt: { gte: since } }],
      },
      select: { key: true, firstAt: true, resolvedAt: true },
    }),
    prisma.errorCount.groupBy({
      by: ["hour"],
      where: {
        kind: { not: BROWSER },
        hour: { gte: new Date(since.getTime() - 3_600_000) },
      },
      _sum: { count: true },
    }),
  ]);
  const lastCheck =
    ticks.findLast((t) => t.ok)?.startedAt ??
    (
      await prisma.jobRun.findFirst({
        where: { name: "alerts", ok: true },
        orderBy: { startedAt: "desc" },
        select: { startedAt: true },
      })
    )?.startedAt ??
    null;
  return {
    lines: watchLines({
      now,
      ticks: ticks.map((t) => ({ at: t.startedAt, ok: t.ok })),
      alerts: alerts.map((a) => ({ key: a.key, from: a.firstAt, to: a.resolvedAt })),
      errors: errors.map((e) => ({ hour: e.hour, count: e._sum.count ?? 0 })),
      configured: { media: roomService() !== null, collab: collabEnv() !== null },
    }),
    lastCheck,
    blind: !lastCheck || now.getTime() - lastCheck.getTime() > CHECK_LATE_MIN * 60_000,
  };
}

/**
 * What broke, by place, in the last 24 hours. For the Service page. Our own server's errors, or
 * what browsers reported: those can be made up by anyone, so they are never shown as one list.
 */
export async function recentErrors(from: "server" | "browser", now = new Date()) {
  return db().errorCount.groupBy({
    by: ["route", "kind", "name"],
    where: {
      kind: from === "browser" ? BROWSER : { not: BROWSER },
      lastAt: { gte: new Date(now.getTime() - HOURS * 3_600_000) },
    },
    _sum: { count: true },
    _max: { lastAt: true, digest: true },
    orderBy: { _sum: { count: "desc" } },
    take: 20,
  });
}

/** Meetings and boards made since a moment. Counts only. */
export async function madeSince(since: Date) {
  const [meetings, boards] = await Promise.all([
    db().meeting.count({ where: { createdAt: { gte: since } } }),
    db().board.count({ where: { createdAt: { gte: since } } }),
  ]);
  return { meetings, boards };
}
