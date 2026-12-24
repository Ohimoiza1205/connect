import "server-only";
import { accountsEnv, serverEnv } from "@/lib/env";
import { db } from "../db";
import { emailState, queueEmails } from "../email/outbox";
import { feedbackWaitingEmail, opsAlertEmail, reportWaitingEmail } from "../mail";
import { URGENT } from "../admin/reports";
import { consume } from "../rate";
import { callMinutes } from "./call-minutes";
import { checkCollab, checkMedia, checkScanner, diskFree } from "./health";
import { BROWSER } from "./errors";
import { log } from "./log";
import { alreadyHandled, autoResolvable, evaluateRules, mostReported, type Signals } from "./rules";

const MIN = 60_000;
/** The test restore runs every week. Two days of room. */
const RESTORE_HOURS = 9 * 24;
/** A network counts as known if that person signed in from it in this many days. */
const KNOWN_NETWORK_DAYS = 90;
/** Anyone can send reports, so they can never fill the owner's mailbox. The list shows the rest. */
const MAX_BROWSER_ALERTS = 3;
/** Who gets alert emails: these roles, when not removed. */
const ALERT_ROLES = ["owner", "administrator"];

export async function gatherSignals(now = new Date()): Promise<Signals> {
  const ago = (min: number) => new Date(now.getTime() - min * MIN);
  const prisma = db();
  const [
    staffFailures15m,
    exports1h,
    jobFailures1h,
    signups1h,
    recentSignIns,
    media,
    collab,
    email,
    errors,
    browser,
    backup,
    restore,
    firstRun,
    backupTries,
    disk,
    minutes,
    scanner,
  ] = await Promise.all([
    prisma.auditEvent.count({
      where: { action: "staff_sign_in_failed", createdAt: { gte: ago(15) } },
    }),
    prisma.auditEvent.count({ where: { action: "data_exported", createdAt: { gte: ago(60) } } }),
    prisma.jobRun.count({ where: { ok: false, startedAt: { gte: ago(60) } } }),
    prisma.user.count({ where: { createdAt: { gte: ago(60) } } }),
    prisma.auditEvent.findMany({
      where: { action: "staff_signed_in", createdAt: { gte: ago(15) }, ipPrefix: { not: null } },
      select: { id: true, actorId: true, ipPrefix: true, createdAt: true },
    }),
    checkMedia(),
    checkCollab(),
    emailState(now),
    prisma.errorCount.aggregate({
      where: { kind: { not: BROWSER }, lastAt: { gte: ago(60) }, hour: { gte: ago(120) } },
      _sum: { count: true },
    }),
    prisma.errorCount.groupBy({
      by: ["hour", "route", "name"],
      where: { kind: BROWSER, lastAt: { gte: ago(60) }, hour: { gte: ago(120) } },
      _sum: { count: true },
    }),
    prisma.jobRun.findFirst({
      where: { name: "backup", ok: true },
      orderBy: { startedAt: "desc" },
    }),
    prisma.jobRun.findFirst({ where: { name: "restore_check" }, orderBy: { startedAt: "desc" } }),
    prisma.jobRun.findFirst({ orderBy: { startedAt: "asc" }, select: { startedAt: true } }),
    prisma.jobRun.count({ where: { name: "backup" } }),
    diskFree(),
    callMinutes(now),
    checkScanner(now),
  ]);

  const newNetworkSignIns: Signals["newNetworkSignIns"] = [];
  for (const e of recentSignIns) {
    if (!e.actorId || !e.ipPrefix) continue;
    const earlier = await prisma.auditEvent.findMany({
      where: {
        action: "staff_signed_in",
        actorId: e.actorId,
        createdAt: {
          lt: e.createdAt,
          gte: new Date(now.getTime() - KNOWN_NETWORK_DAYS * 24 * 60 * MIN),
        },
      },
      select: { ipPrefix: true },
      take: 200,
    });
    // The very first sign-in has nothing to compare with, so it is not "new".
    if (earlier.length === 0 || earlier.some((x) => x.ipPrefix === e.ipPrefix)) continue;
    const staff = await prisma.staffMember.findUnique({
      where: { id: e.actorId },
      select: { name: true },
    });
    newNetworkSignIns.push({
      eventId: e.id,
      staffName: staff?.name ?? "A staff member",
      ipPrefix: e.ipPrefix,
    });
  }

  const servicesDown = [media, collab, scanner]
    .filter((c) => c.state === "down")
    .map((c) => ({ name: c.name, label: c.label }));
  // A development computer has no backups. On a server that should have them, none at all counts from
  // the first job it ran, so backups that never worked are noticed too.
  const backupDue = backupTries > 0 || Boolean(serverEnv().BACKUPS_EXPECTED);
  const hoursSince = (d: Date | undefined) => (d ? (now.getTime() - d.getTime()) / 3_600_000 : 0);
  return {
    staffFailures15m,
    exports1h,
    jobFailures1h,
    signups1h,
    newNetworkSignIns,
    servicesDown,
    email,
    errors1h: errors._sum.count ?? 0,
    browserReports: mostReported(browser.map((b) => ({ ...b, count: b._sum.count ?? 0 }))),
    backupAgeHours: backupDue ? hoursSince(backup?.startedAt ?? firstRun?.startedAt) : null,
    diskFree: disk,
    boardsUnsaved: collab.state === "down" ? null : (collab.unsaved ?? 0),
    callMinutes: minutes.limit === null ? null : { used: minutes.used, limit: minutes.limit },
    virusListDays: scanner.listDays ?? null,
    restoreFailed: restore ? !restore.ok || hoursSince(restore.startedAt) > RESTORE_HOURS : false,
  };
}

/**
 * Evaluate the rules, open or update alerts, clear the ones that fixed themselves and email new
 * ones to the owner and administrators. Runs from the jobs tick every five minutes.
 */
export async function runAlerts(now = new Date()) {
  const prisma = db();
  const signals = await gatherSignals(now);
  const candidates = evaluateRules(signals);
  let opened = 0;
  let resolved = 0;

  for (const c of candidates) {
    const open = await prisma.opsAlert.findFirst({ where: { key: c.key, resolvedAt: null } });
    if (open) {
      await prisma.opsAlert.update({
        where: { id: open.id },
        data: { count: { increment: 1 }, lastAt: now, message: c.message },
      });
    } else {
      const last = await prisma.opsAlert.findFirst({
        where: { key: c.key },
        orderBy: { firstAt: "desc" },
      });
      if (alreadyHandled(last, c.key, now)) {
        await prisma.opsAlert.update({ where: { id: last!.id }, data: { lastAt: now } });
        continue;
      }
      if (c.kind === "browser_reports") {
        const others = await prisma.opsAlert.count({
          where: { kind: c.kind, key: { startsWith: c.key.split("/")[0]! }, resolvedAt: null },
        });
        if (others >= MAX_BROWSER_ALERTS) continue;
      }
      await prisma.opsAlert.create({
        data: {
          kind: c.kind,
          key: c.key,
          severity: c.severity,
          message: c.message,
          firstAt: now,
          lastAt: now,
          notifiedAt: c.noEmail ? now : null,
        },
      });
      opened++;
      log("warn", "alert_opened", { kind: c.kind, severity: c.severity });
    }
  }

  const stillOpen = await prisma.opsAlert.findMany({
    where: { resolvedAt: null },
    select: { id: true, key: true },
  });
  for (const a of stillOpen) {
    if (autoResolvable(a.key, signals)) {
      await prisma.opsAlert.update({
        where: { id: a.id },
        data: { resolvedAt: now, resolvedBy: "system" },
      });
      resolved++;
    }
  }

  const notified = await notifyNewAlerts(now);
  await notifyNewReports(now);
  await notifyNewFeedback(now);
  return { checked: candidates.length, opened, resolved, notified };
}

const alertedStaff = () =>
  db().staffMember.findMany({
    where: { removedAt: null, role: { in: ALERT_ROLES } },
    select: { id: true, email: true },
  });

/**
 * A report must not wait until someone happens to open Admin. A new one that is to be read first
 * (a child sent it, or it is about someone's safety) is emailed at most once an hour, the others
 * once a day. The email says nothing about the people: that stays in Admin.
 */
async function notifyNewReports(now: Date): Promise<void> {
  const prisma = db();
  const recent = { status: "open", createdAt: { gte: new Date(now.getTime() - 48 * 60 * MIN) } };
  for (const first of [true, false]) {
    const report = await prisma.userReport.findFirst({
      where: first ? { ...recent, ...URGENT } : { ...recent, NOT: URGENT },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (!report) continue;
    const staff = await alertedStaff();
    const keys = staff.map((s) => `report:${report.id}:${s.id}`);
    // Told about this one already. When others came first, this one waits for its turn below.
    if (await prisma.emailJob.count({ where: { dedupeKey: { in: keys } } })) continue;
    if (!(await consume(`report-email:${first}`, 1, first ? 3600 : 86_400))) continue;
    const link = `${accountsEnv().APP_URL}/admin/reports`;
    await queueEmails(
      staff.map((s, i) => ({
        kind: "ops_alert" as const,
        email: reportWaitingEmail(s.email, first, link),
        dedupeKey: keys[i],
      })),
    );
  }
}

/** Feedback is emailed at most once an hour, and the email does not repeat what it says (D-090). */
async function notifyNewFeedback(now: Date): Promise<void> {
  const prisma = db();
  const newest = await prisma.feedback.findFirst({
    where: { closedAt: null, createdAt: { gte: new Date(now.getTime() - 48 * 60 * MIN) } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!newest) return;
  const staff = await alertedStaff();
  const keys = staff.map((s) => `feedback:${newest.id}:${s.id}`);
  if (await prisma.emailJob.count({ where: { dedupeKey: { in: keys } } })) return;
  if (!(await consume("feedback-email", 1, 3600))) return;
  const link = `${accountsEnv().APP_URL}/admin/feedback`;
  await queueEmails(
    staff.map((s, i) => ({
      kind: "ops_alert" as const,
      email: feedbackWaitingEmail(s.email, link),
      dedupeKey: keys[i],
    })),
  );
}

async function notifyNewAlerts(now: Date): Promise<number> {
  const prisma = db();
  const pending = await prisma.opsAlert.findMany({
    where: { resolvedAt: null, notifiedAt: null },
    orderBy: { firstAt: "asc" },
    take: 20,
  });
  if (pending.length === 0) return 0;
  const staff = await alertedStaff();
  const link = `${accountsEnv().APP_URL}/admin/operations`;
  // Queue first, then mark as told: a crash in between repeats the step, and the key stops a second
  // copy. The other way round, an alert could be marked as told and never sent.
  await queueEmails(
    pending.flatMap((a) =>
      staff.map((s) => ({
        kind: "ops_alert" as const,
        email: opsAlertEmail(s.email, a.message, link),
        dedupeKey: `ops-alert:${a.id}:${s.id}`,
      })),
    ),
  );
  await prisma.opsAlert.updateMany({
    where: { id: { in: pending.map((a) => a.id) }, notifiedAt: null },
    data: { notifiedAt: now },
  });
  return pending.length;
}
