import "server-only";
import { inviteOnly } from "../admission";
import { listBrakes } from "../brakes";
import { db } from "../db";
import { liveMeetings } from "../ops/operations";
import { clearsItself } from "../ops/rules";
import { lastDay, madeSince, perDay } from "../ops/watch";
import { canStaff } from "../policy/staff";
import { ALERT_ADVICE } from "./advice";
import { USER_LIST_FIELDS } from "./fields";
import { feedbackWaiting } from "./feedback";
import { reportQueue } from "./reports";

export type NeedsYou = {
  key: string;
  urgent: boolean;
  title: string;
  /** Which part of Connect it is about, in a word. */
  area: string;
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

/** The downloads an alert is about: the hour that it looked at, up to when it was last seen. */
const downloadsOf = (a: { firstAt: Date; lastAt: Date }) =>
  `/admin/audit?${new URLSearchParams({
    action: "data_exported",
    from: new Date(a.firstAt.getTime() - 3_600_000).toISOString(),
    to: new Date(a.lastAt.getTime() + 60_000).toISOString(),
  })}`;

const NEWEST = 6;

/** Everything on the first Admin page (D-050): what needs the owner, then how the day went. */
export async function today(staff: { id: string; role: string }, now = new Date()) {
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const visit = await lastVisit(staff.id, now);
  const [day, alerts, reports, brakes, live, people, made, total, days, newest] = await Promise.all(
    [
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
      perDay(now),
      can("view_users")
        ? db().user.findMany({
            select: USER_LIST_FIELDS,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: NEWEST,
          })
        : null,
    ],
  );

  const items: NeedsYou[] = [];
  if (day.blind) {
    items.push({
      key: "blind",
      urgent: true,
      area: "Checks",
      title: day.lastCheck
        ? "Connect has stopped checking itself"
        : "Connect has never checked itself",
      advice: "The background worker may have stopped.",
      since: day.lastCheck,
      link: { href: "/admin/operations", label: "Open Operations" },
    });
  }
  if (reports && reports.cases > 0) {
    items.push({
      key: "reports",
      urgent: reports.first > 0,
      area: "Reports",
      title:
        reports.first > 0 && reports.first < reports.cases
          ? `${reports.cases} people were reported, ${reports.first} of them urgent`
          : reports.cases === 1
            ? "1 person was reported"
            : `${reports.cases} people were reported`,
      advice: reports.first > 0 ? "Read the urgent ones first." : "Read what was sent and decide.",
      since: reports.oldest,
      link: { href: "/admin/reports", label: "Read and decide" },
    });
  }
  for (const a of alerts) {
    const known = ALERT_ADVICE[a.kind];
    items.push({
      key: a.id,
      urgent: a.severity === "critical",
      area: known?.area ?? "Service",
      title: a.message.replace(/\.$/, ""),
      advice: known?.advice ?? "Look at the service page.",
      since: a.firstAt,
      link:
        a.kind === "mass_export"
          ? { href: downloadsOf(a), label: "See who" }
          : (known?.link ?? { href: "/admin/operations", label: "Open Operations" }),
      alertId: can("resolve_alerts") && !clearsItself(a.key) ? a.id : undefined,
    });
  }
  const feedback = can("handle_feedback") ? await feedbackWaiting() : null;
  if (feedback?.count) {
    items.push({
      key: "feedback",
      urgent: false,
      area: "Feedback",
      title:
        feedback.count === 1 ? "1 person sent feedback" : `${feedback.count} messages of feedback`,
      advice: "Read it, and answer if you like.",
      since: feedback.oldest,
      link: { href: "/admin/feedback", label: "Read" },
    });
  }
  const invited =
    can("admit_people") && !(await inviteOnly()) ? await db().signupInvite.count() : 0;
  if (invited > 0) {
    items.push({
      key: "open-door",
      urgent: false,
      area: "Accounts",
      title: "Anyone can make an account, not only the people you invited",
      advice: `${invited === 1 ? "1 person is" : `${invited} people are`} on your list.`,
      since: null,
      link: { href: "/admin/joining", label: "Who can join" },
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
    days,
    newest,
  };
}

export type Today = Awaited<ReturnType<typeof today>>;

/** Small numbers beside the menu items, so what waits is visible from every page. */
export async function menuCounts(role: string) {
  const [alerts, reports, staff, invites, feedback] = await Promise.all([
    canStaff(role, "view_operations").allowed
      ? db().opsAlert.count({ where: { resolvedAt: null } })
      : 0,
    canStaff(role, "handle_reports").allowed
      ? db()
          .userReport.groupBy({ by: ["targetId"], where: { status: "open" } })
          .then((people) => people.length)
      : 0,
    db().staffMember.count({ where: { removedAt: null } }),
    db().staffInvite.count({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    }),
    canStaff(role, "handle_feedback").allowed
      ? db().feedback.count({ where: { closedAt: null } })
      : 0,
  ]);
  // Who else can open Admin, or could: the page about staff is of no use while there is one owner.
  return { alerts, reports, feedback, team: staff + invites };
}
