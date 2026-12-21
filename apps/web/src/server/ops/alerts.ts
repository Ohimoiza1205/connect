import "server-only";
import { accountsEnv } from "@/lib/env";
import { db } from "../db";
import { opsAlertEmail, sendEmail } from "../mail";
import { checkCollab, checkMedia } from "./health";
import { log } from "./log";
import { autoResolvable, evaluateRules, type Signals } from "./rules";

const MIN = 60_000;
/** A network counts as known if that person signed in from it in this many days. */
const KNOWN_NETWORK_DAYS = 90;
/** Who gets alert emails: these roles, when not removed. */
const ALERT_ROLES = ["owner", "administrator"];

export async function gatherSignals(now = new Date()): Promise<Signals> {
  const ago = (min: number) => new Date(now.getTime() - min * MIN);
  const prisma = db();
  const [staffFailures15m, exports1h, jobFailures1h, signups1h, recentSignIns, media, collab] =
    await Promise.all([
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

  const servicesDown = [media, collab]
    .filter((c) => c.state === "down")
    .map((c) => ({ name: c.name, label: c.label }));
  return { staffFailures15m, exports1h, jobFailures1h, signups1h, newNetworkSignIns, servicesDown };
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
      await prisma.opsAlert.create({
        data: {
          kind: c.kind,
          key: c.key,
          severity: c.severity,
          message: c.message,
          firstAt: now,
          lastAt: now,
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
  return { checked: candidates.length, opened, resolved, notified };
}

async function notifyNewAlerts(now: Date): Promise<number> {
  const prisma = db();
  const pending = await prisma.opsAlert.findMany({
    where: { resolvedAt: null, notifiedAt: null },
    orderBy: { firstAt: "asc" },
    take: 20,
  });
  if (pending.length === 0) return 0;
  const staff = await prisma.staffMember.findMany({
    where: { removedAt: null, role: { in: ALERT_ROLES } },
    select: { email: true },
  });
  const link = `${accountsEnv().APP_URL}/admin/operations`;
  for (const a of pending) {
    // Claim first, so two ticks at once never email the same alert twice.
    const claimed = await prisma.opsAlert.updateMany({
      where: { id: a.id, notifiedAt: null },
      data: { notifiedAt: now },
    });
    if (claimed.count !== 1) continue;
    await Promise.all(
      staff.map((s) =>
        sendEmail(opsAlertEmail(s.email, a.message, link)).catch((error) =>
          log("error", "alert_email_failed", { error: String(error).slice(0, 200) }),
        ),
      ),
    );
  }
  return pending.length;
}
