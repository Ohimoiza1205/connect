import "server-only";
import { collabEnv, scannerEnv, serverEnv } from "@/lib/env";
import { signInternal } from "../boards/token";
import { roomService } from "../calls/media";
import { db } from "../db";
import { explainFailure } from "../email/history";
import { emailState } from "../email/outbox";
import { listDate, scannerVersion } from "../scan/clamd";
import { ALERT_RULES } from "./rules";

export type CheckState = "ok" | "down" | "late" | "low" | "not_configured";
export type Check = {
  name: string;
  label: string;
  state: CheckState;
  ms?: number;
  detail?: string;
};

/** Jobs should tick every minute; a tick older than this counts as late. */
export const TICK_LATE_MINUTES = 5;
const TIMEOUT_MS = 3000;

async function timed<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const start = performance.now();
  const value = await fn();
  return { ms: Math.round(performance.now() - start), value };
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS)),
  ]);
}

export async function checkDatabase(): Promise<Check> {
  try {
    const { ms } = await timed(() => withTimeout(db().$queryRaw`SELECT 1`));
    return { name: "database", label: "Database", state: "ok", ms };
  } catch {
    return { name: "database", label: "Database", state: "down" };
  }
}

/** LiveKit media server: rooms open now, or down. */
export async function checkMedia(): Promise<Check & { rooms?: number; participants?: number }> {
  const rooms = roomService();
  if (!rooms) return { name: "media", label: "Video calls (LiveKit)", state: "not_configured" };
  try {
    const { ms, value } = await timed(() => withTimeout(rooms.listRooms()));
    const participants = value.reduce((n, r) => n + r.numParticipants, 0);
    return {
      name: "media",
      label: "Video calls (LiveKit)",
      state: "ok",
      ms,
      rooms: value.length,
      participants,
    };
  } catch {
    return { name: "media", label: "Video calls (LiveKit)", state: "down" };
  }
}

/** Whiteboard sync server: open boards and connections, or down. */
export async function checkCollab(): Promise<
  Check & { boards?: number; connections?: number; unsaved?: number }
> {
  const env = collabEnv();
  if (!env) return { name: "collab", label: "Whiteboards (sync server)", state: "not_configured" };
  const path = "/internal/stats";
  const { ts, mac } = signInternal(path, "", env.secret, Math.floor(Date.now() / 1000));
  try {
    const { ms, value } = await timed(async () => {
      const res = await fetch(`${env.internalUrl}${path}?ts=${ts}&mac=${mac}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      return (await res.json()) as { boards: number; connections: number; unsaved?: number };
    });
    return {
      name: "collab",
      label: "Whiteboards (sync server)",
      state: "ok",
      ms,
      boards: value.boards,
      connections: value.connections,
      unsaved: value.unsaved ?? 0,
    };
  } catch {
    return { name: "collab", label: "Whiteboards (sync server)", state: "down" };
  }
}

/** Background jobs: the last tick should be recent. */
export async function checkJobs(now = new Date()): Promise<Check> {
  if (!serverEnv().JOBS_SECRET) {
    return { name: "jobs", label: "Background jobs", state: "not_configured" };
  }
  try {
    const last = await db().jobRun.findFirst({
      where: { name: "tick" },
      orderBy: { startedAt: "desc" },
      select: { startedAt: true, ok: true },
    });
    if (!last)
      return { name: "jobs", label: "Background jobs", state: "late", detail: "never ran" };
    const ageMin = (now.getTime() - last.startedAt.getTime()) / 60_000;
    if (ageMin > TICK_LATE_MINUTES) {
      return {
        name: "jobs",
        label: "Background jobs",
        state: "late",
        detail: `last ran ${Math.round(ageMin)} minutes ago`,
      };
    }
    return {
      name: "jobs",
      label: "Background jobs",
      state: last.ok ? "ok" : "down",
      detail: last.ok ? undefined : "last run failed",
    };
  } catch {
    return { name: "jobs", label: "Background jobs", state: "down" };
  }
}

/** Email: set up, going out, and not piling up. */
export async function checkEmail(now = new Date()): Promise<Check> {
  const env = serverEnv();
  if (env.EMAIL_TRANSPORT === "outbox") {
    return {
      name: "email",
      label: "Email",
      state: "ok",
      detail: "development outbox, nothing is sent",
    };
  }
  if (!env.SMTP_URL) return { name: "email", label: "Email", state: "not_configured" };
  try {
    const s = await emailState(now);
    const base = { name: "email", label: "Email" };
    if (s.failing) {
      const why = s.lastError
        ? explainFailure("failed", s.lastError)
        : "The last emails could not be sent";
      return { ...base, state: "down", detail: `${why}. ${s.waiting} waiting.` };
    }
    if (s.behindMin >= ALERT_RULES.emailBehindMin) {
      return { ...base, state: "late", detail: `${s.waiting} emails waiting` };
    }
    return {
      ...base,
      state: "ok",
      detail: s.waiting ? `${s.waiting} waiting to go out` : undefined,
    };
  } catch {
    return { name: "email", label: "Email", state: "down" };
  }
}

/** Free space on the server's disk in percent, written down by the backup program (D-068). */
export async function diskFree(): Promise<number | null> {
  const last = await db().jobRun.findFirst({
    where: { name: "disk", startedAt: { gte: new Date(Date.now() - 3 * 3_600_000) } },
    orderBy: { startedAt: "desc" },
    select: { summary: true },
  });
  const free = (last?.summary as { freePercent?: unknown } | null)?.freePercent;
  return typeof free === "number" ? free : null;
}

/** The disk that the database and its backups share. */
export async function checkDisk(): Promise<Check> {
  const base = { name: "disk", label: "Disk space" };
  try {
    const free = await diskFree();
    if (free === null) return { ...base, state: "not_configured" };
    return { ...base, state: free < ALERT_RULES.diskLow ? "low" : "ok", detail: `${free}% free` };
  } catch {
    return { ...base, state: "down" };
  }
}

/** The virus scanner for uploads: it answers, and its list of known viruses is recent. */
export async function checkScanner(now = new Date()): Promise<Check & { listDays?: number }> {
  const base = { name: "scanner", label: "Virus scanner" };
  const to = scannerEnv();
  if (!to) return { ...base, state: "not_configured" };
  try {
    const { ms, value } = await timed(() => scannerVersion(to, TIMEOUT_MS));
    const made = listDate(value);
    if (!made) return { ...base, state: "down", detail: "It has no list of viruses" };
    const listDays = Math.max(0, Math.floor((now.getTime() - made.getTime()) / 86_400_000));
    return {
      ...base,
      state: listDays >= ALERT_RULES.virusListDays ? "late" : "ok",
      ms,
      listDays,
      detail: `List of viruses from ${made.toISOString().slice(0, 10)}`,
    };
  } catch {
    return { ...base, state: "down", detail: "Files cannot be added until it answers" };
  }
}

/**
 * Whether an uptime monitor should call. Late jobs count on the production server: when the disk is
 * full the database still answers, but no job runs, so no alert could ever be sent from here.
 */
export const isReady = (checks: { database: Check; jobs: Check }) =>
  checks.database.state === "ok" &&
  !(checks.jobs.state === "late" && Boolean(serverEnv().BACKUPS_EXPECTED));

export async function allChecks(now = new Date()) {
  const [database, media, collab, jobs, email, disk, scanner] = await Promise.all([
    checkDatabase(),
    checkMedia(),
    checkCollab(),
    checkJobs(now),
    checkEmail(now),
    checkDisk(),
    checkScanner(now),
  ]);
  return { database, media, collab, jobs, email, disk, scanner };
}
