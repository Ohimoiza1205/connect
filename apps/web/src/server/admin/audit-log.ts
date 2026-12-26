import "server-only";
import { cookies } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import type { AuditAction } from "../audit";
import { db } from "../db";
import { isTimeZone, utcToZoned, zonedToUtc } from "../meetings/time";
import { AUDIT_FIELDS } from "./queries";

export const ZONE_COOKIE = "connect_admin_zone";

/** The time zone of the person looking, once their browser has said so. */
export async function staffZone(): Promise<string> {
  const zone = (await cookies()).get(ZONE_COOKIE)?.value ?? "";
  return zone && isTimeZone(zone) ? zone : "UTC";
}

/** Looking at a page is recorded too, and would bury what was done. */
const LOOKS: AuditAction[] = [
  "admin_viewed_user",
  "admin_viewed_people",
  "admin_viewed_reports",
  "admin_viewed_live",
  "admin_viewed_calls",
  "admin_viewed_feedback",
];

export type AuditFilter = {
  action: string;
  /** staff, user or all */
  who: string;
  target: string;
  /** A day such as 2026-12-15, in the time zone of the person looking. */
  day: string;
  /** Exact times, for links from an alert. */
  from: Date | null;
  to: Date | null;
  /** Show the pages staff looked at as well. */
  looks: boolean;
};

/** Nothing was recorded outside of these, and dates much further out stop working. */
const EARLIEST = Date.UTC(2000, 0, 1);
const LATEST = Date.UTC(2200, 0, 1);

/** Read the filter from an address. Without one: what staff did, without what they looked at. */
export function auditFilter(get: (key: string) => string): AuditFilter {
  const time = (v: string) => {
    const d = new Date(v);
    return v && d.getTime() > EARLIEST && d.getTime() < LATEST ? d : null;
  };
  const day = get("day");
  // 31 February and the like would silently become another day.
  const real = /^\d{4}-\d{2}-\d{2}$/.test(day) ? time(`${day}T12:00:00Z`) : null;
  const who = get("who");
  const narrow = Boolean(get("action") || get("target"));
  return {
    action: get("action"),
    who: who === "staff" || who === "user" || who === "all" ? who : narrow ? "all" : "staff",
    target: get("target"),
    day: real?.toISOString().slice(0, 10) === day ? day : "",
    from: time(get("from")),
    to: time(get("to")),
    looks: get("looks") === "1",
  };
}

/** The same filter as an address, so the pages and the download show the same entries. */
export function auditQuery(f: AuditFilter, page?: number): string {
  return new URLSearchParams(
    Object.entries({
      action: f.action,
      who: f.who,
      target: f.target,
      day: f.day,
      from: f.from?.toISOString() ?? "",
      to: f.to?.toISOString() ?? "",
      looks: f.looks ? "1" : "",
      page: page && page > 1 ? String(page) : "",
    }).filter(([, v]) => v),
  ).toString();
}

const nextDay = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export function auditWhere(f: AuditFilter, zone: string): Prisma.AuditEventWhereInput {
  const from = (f.day && zonedToUtc(f.day, "00:00", zone)) || f.from;
  const to = (f.day && zonedToUtc(nextDay(f.day), "00:00", zone)) || f.to;
  return {
    ...(f.action
      ? { action: f.action }
      : f.who === "staff" && !f.looks
        ? { action: { notIn: LOOKS } }
        : {}),
    ...(f.who === "all" ? {} : { actorKind: f.who }),
    ...(f.target ? { OR: [{ targetId: f.target }, { actorId: f.target }] } : {}),
    ...(from || to
      ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } }
      : {}),
  };
}

const ORDER: Prisma.AuditEventOrderByWithRelationInput[] = [{ createdAt: "desc" }, { id: "desc" }];
const PAGE = 100;

export async function listAudit(f: AuditFilter, zone: string, page: number) {
  const where = auditWhere(f, zone);
  const total = await db().auditEvent.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const at = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  const [rows, often] = await Promise.all([
    db().auditEvent.findMany({
      where,
      select: AUDIT_FIELDS,
      orderBy: ORDER,
      take: PAGE,
      skip: (at - 1) * PAGE,
    }),
    // One kind of event in a short time: the question is who did it again and again.
    f.action && !f.target && (f.day || f.from)
      ? db().auditEvent.groupBy({
          by: ["actorId"],
          where: { AND: [where, { actorId: { not: null } }] },
          _count: { _all: true },
          orderBy: { _count: { id: "desc" } },
          take: 5,
        })
      : [],
  ]);
  const days: { day: string; rows: typeof rows }[] = [];
  for (const row of rows) {
    const day = utcToZoned(row.createdAt, zone).date;
    const last = days.at(-1);
    if (last?.day === day) last.rows.push(row);
    else days.push({ day, rows: [row] });
  }
  return {
    days,
    total,
    page: at,
    pages,
    often: often
      .filter((o) => o._count._all > 1)
      .map((o) => ({ id: o.actorId!, times: o._count._all })),
  };
}

/** Every entry of a filter, newest first, a few thousand at a time so memory stays flat. */
export async function* auditRows(f: AuditFilter, zone: string, size = 2000) {
  const where = auditWhere(f, zone);
  let last: { id: string; createdAt: Date } | null = null;
  for (;;) {
    const rows: Prisma.AuditEventGetPayload<{ select: typeof AUDIT_FIELDS }>[] =
      await db().auditEvent.findMany({
        where: last
          ? {
              AND: [
                where,
                {
                  OR: [
                    { createdAt: { lt: last.createdAt } },
                    { createdAt: last.createdAt, id: { lt: last.id } },
                  ],
                },
              ],
            }
          : where,
        select: AUDIT_FIELDS,
        orderBy: ORDER,
        take: size,
      });
    if (rows.length > 0) yield rows;
    last = rows.at(-1) ?? null;
    if (!last || rows.length < size) return;
  }
}
