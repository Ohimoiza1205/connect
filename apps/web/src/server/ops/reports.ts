import "server-only";
import { db } from "../db";
import { perDay, toCsv } from "./csv";

const DAY = 86_400_000;

/**
 * Daily usage report (ADM 3.18): counts per UTC day, no personal data, so any role that may see
 * analytics and download reports can have it. Logged by the route.
 */
export async function dailyUsageCsv(now = new Date(), days = 90): Promise<string> {
  const from = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * DAY,
  );
  const since = { gte: from };
  const prisma = db();
  const [accounts, onboarded, meetings, boards, classes, downloads, erased, signIns] =
    await Promise.all([
      prisma.user.findMany({ where: { createdAt: since }, select: { createdAt: true } }),
      prisma.user.findMany({ where: { onboardedAt: since }, select: { onboardedAt: true } }),
      prisma.meeting.findMany({ where: { createdAt: since }, select: { createdAt: true } }),
      prisma.board.findMany({ where: { createdAt: since }, select: { createdAt: true } }),
      prisma.classroom.findMany({ where: { createdAt: since }, select: { createdAt: true } }),
      prisma.auditEvent.findMany({
        where: { action: "data_exported", createdAt: since },
        select: { createdAt: true },
      }),
      prisma.auditEvent.findMany({
        where: { action: "account_erased", createdAt: since },
        select: { createdAt: true },
      }),
      prisma.auditEvent.findMany({
        where: { action: "signed_in", actorKind: "user", createdAt: since },
        select: { createdAt: true, actorId: true },
      }),
    ]);
  const at = (rows: { createdAt: Date }[]) =>
    perDay(
      rows.map((r) => r.createdAt),
      days,
      now,
    );
  const cols = [
    at(accounts),
    perDay(
      onboarded.flatMap((r) => (r.onboardedAt ? [r.onboardedAt] : [])),
      days,
      now,
    ),
    at(meetings),
    at(boards),
    at(classes),
    at(downloads),
    at(erased),
  ];
  // Distinct people signed in per day.
  const active = new Map<string, Set<string>>();
  for (const s of signIns) {
    const key = s.createdAt.toISOString().slice(0, 10);
    if (!active.has(key)) active.set(key, new Set());
    if (s.actorId) active.get(key)!.add(s.actorId);
  }
  const rows = [...cols[0]!.keys()].map((day) => [
    day,
    ...cols.map((c) => c.get(day) ?? 0),
    active.get(day)?.size ?? 0,
  ]);
  return toCsv(
    [
      "date_utc",
      "new_accounts",
      "finished_sign_up",
      "meetings_created",
      "boards_created",
      "classes_created",
      "data_downloads",
      "accounts_erased",
      "people_signed_in",
    ],
    rows,
  );
}
