import "server-only";
import { collabEnv, serverEnv } from "@/lib/env";
import { signInternal } from "../boards/token";
import { roomService } from "../calls/media";
import { db } from "../db";
import { explainFailure } from "../email/history";
import { emailState } from "../email/outbox";
import { ALERT_RULES } from "./rules";

export type CheckState = "ok" | "down" | "late" | "not_configured";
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
export async function checkCollab(): Promise<Check & { boards?: number; connections?: number }> {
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
      return (await res.json()) as { boards: number; connections: number };
    });
    return {
      name: "collab",
      label: "Whiteboards (sync server)",
      state: "ok",
      ms,
      boards: value.boards,
      connections: value.connections,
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

export async function allChecks(now = new Date()) {
  const [database, media, collab, jobs, email] = await Promise.all([
    checkDatabase(),
    checkMedia(),
    checkCollab(),
    checkJobs(now),
    checkEmail(now),
  ]);
  return { database, media, collab, jobs, email };
}
