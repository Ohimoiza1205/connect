import "server-only";
import { listBrakes } from "../brakes";
import { db } from "../db";
import { liveMeetings } from "../ops/operations";
import { clearsItself } from "../ops/rules";
import { lastDay, madeSince } from "../ops/watch";
import { canStaff } from "../policy/staff";
import { ALERT_ADVICE } from "./advice";
import { reportQueue } from "./reports";

export type NeedsYou = {
  key: string;
  urgent: boolean;
  title: string;
  /** What to do about it, in a sentence. */
  advice: string;
  since: Date | null;
  link: { href: string; label: string } | null;
  /** An alert that can be marked as handled right here. */
  alertId?: string;
};

/** The visit before this one: "since you last looked". A week ago when there was none. */
async function lastVisit(staffId: string, now: Date) {
  const [, before] = await db().auditEvent.findMany({
    where: { action: "staff_signed_in", actorId: staffId },
    orderBy: { createdAt: "desc" },
    take: 2,
    select: { createdAt: true },
  });
  return before
    ? { at: before.createdAt, first: false }
    : { at: new Date(now.getTime() - 7 * 86_400_000), first: true };
}

/** Everything on the first Admin page (D-050): what needs the owner, then how the day went. */
export async function today(staff: { id: string; role: string }, now = new Date()) {
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const visit = await lastVisit(staff.id, now);
  const [day, alerts, reports, brakes, live, people, made, total] = await Promise.all([
    lastDay(now),
    db().opsAlert.findMany({
      where: { resolvedAt: null },
      orderBy: [{ firstAt: "asc" }],
      take: 50,
    }),
    can("handle_reports") ? reportQueue() : null,
    listBrakes(),
    liveMeetings(),
    db().user.count({ where: { createdAt: { gte: visit.at } } }),
    madeSince(visit.at),
    db().user.count(),
  ]);

  const items: NeedsYou[] = [];
  if (day.blind) {
    items.push({
      key: "blind",
      urgent: true,
      title: day.lastCheck
        ? "Connect has stopped checking itself"
        : "Connect has never checked itself",
      advice:
        "Until it does, Admin cannot tell you when something breaks. The background worker may have stopped, or the check fails. Operations shows which.",
      since: day.lastCheck,
      link: { href: "/admin/operations", label: "Open Operations" },
    });
  }
  if (reports && reports.cases > 0) {
    items.push({
      key: "reports",
      urgent: reports.first > 0,
      title:
        reports.cases === 1 ? "1 person was reported" : `${reports.cases} people were reported`,
      advice:
        reports.first > 0
          ? "A child sent one of the reports, or someone's safety is at stake. Read those first."
          : "Read what was sent and decide.",
      since: reports.oldest,
      link: { href: "/admin/reports", label: "Read and decide" },
    });
  }
  for (const a of alerts) {
    const known = ALERT_ADVICE[a.kind];
    items.push({
      key: a.id,
      urgent: a.severity === "critical",
      title: a.message.replace(/\.$/, ""),
      advice: known?.advice ?? "Look at the service page.",
      since: a.firstAt,
      link: known?.link ?? { href: "/admin/operations", label: "Open Operations" },
      alertId: can("resolve_alerts") && !clearsItself(a.key) ? a.id : undefined,
    });
  }
  items.sort((a, b) => Number(b.urgent) - Number(a.urgent));

  return {
    now,
    items,
    blind: day.blind,
    lastCheck: day.lastCheck,
    lines: day.lines,
    brakes: brakes.filter((b) => b.active),
    live: live && {
      meetings: live.length,
      people: live.reduce((n, m) => n + m.participants, 0),
    },
    visit: { ...visit, people, ...made },
    total,
  };
}

export type Today = Awaited<ReturnType<typeof today>>;

/** Small numbers beside the menu items, so what waits is visible from every page. */
export async function menuCounts(role: string) {
  const [alerts, reports] = await Promise.all([
    canStaff(role, "view_operations").allowed
      ? db().opsAlert.count({ where: { resolvedAt: null } })
      : 0,
    canStaff(role, "handle_reports").allowed
      ? db()
          .userReport.groupBy({ by: ["targetId"], where: { status: "open" } })
          .then((people) => people.length)
      : 0,
  ]);
  return { alerts, reports };
}
