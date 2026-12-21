import { collabEnv, mediaEnv, serverEnv } from "@/lib/env";

/**
 * System status (WEB-04): every component's state comes from a real check run at request time,
 * or is declared "not launched" because the component does not exist yet. Never hard-code
 * "operational". Services that are optional on a server (video calls, whiteboards) are checked
 * when this server has them set up, and shown as "not launched" when it does not.
 */
export type ComponentState = "operational" | "degraded" | "down" | "not_launched";

export type ComponentStatus = {
  id: string;
  name: string;
  state: ComponentState;
  detail: string;
};

export type Check = {
  id: string;
  name: string;
  /** Resolves with a short detail when healthy, throws when not. */
  run: () => Promise<string>;
};

const CHECK_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

export async function runCheck(
  check: Check,
  timeoutMs = CHECK_TIMEOUT_MS,
): Promise<ComponentStatus> {
  const started = performance.now();
  try {
    const detail = await withTimeout(check.run(), timeoutMs);
    const ms = Math.round(performance.now() - started);
    return {
      id: check.id,
      name: check.name,
      state: ms > timeoutMs / 2 ? "degraded" : "operational",
      detail,
    };
  } catch {
    // Never show raw error text publicly; it can leak internals.
    return { id: check.id, name: check.name, state: "down", detail: "The check failed." };
  }
}

/** Checks for components that exist today. */
export const liveChecks: Check[] = [
  {
    id: "web",
    name: "Website and app server",
    run: async () => {
      const env = serverEnv(); // throws if configuration is invalid
      return `Answering requests (version ${env.APP_VERSION}).`;
    },
  },
  {
    id: "accounts",
    name: "Accounts and sign-in",
    run: async () => {
      // Loaded here so the website still renders its status when no database is configured.
      const { db } = await import("./db");
      await db().$queryRaw`SELECT 1`;
      return "Sign-in and the account database are answering.";
    },
  },
];

/** Classes live in the main database, so they work when it answers. */
const classesCheck: Check = {
  id: "classes",
  name: "Classes and assignments",
  run: async () => {
    const { db } = await import("./db");
    await db().$queryRaw`SELECT 1`;
    return "Classes, assignments and files are answering.";
  },
};

const meetingsCheck: Check = {
  id: "meetings",
  name: "Meetings",
  run: async () => {
    const { roomService } = await import("./calls/media");
    const rooms = roomService();
    if (!rooms) throw new Error("not configured");
    await rooms.listRooms();
    return "The video call server is answering.";
  },
};

const whiteboardsCheck: Check = {
  id: "whiteboards",
  name: "Whiteboards",
  run: async () => {
    const env = collabEnv();
    if (!env) throw new Error("not configured");
    const res = await fetch(`${env.internalUrl}/health`, {
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return "The whiteboard sync server is answering.";
  },
};

/** Components this server does not run. Each is checked once its service is set up. */
export function notLaunchedHere(): { id: string; name: string; phase: string }[] {
  const out: { id: string; name: string; phase: string }[] = [];
  if (!mediaEnv())
    out.push({ id: "meetings", name: "Meetings", phase: "not set up on this server" });
  if (!collabEnv()) {
    out.push({ id: "whiteboards", name: "Whiteboards", phase: "not set up on this server" });
  }
  return out;
}

/** Every check this server can run now. */
export function serverChecks(): Check[] {
  return [
    ...liveChecks,
    ...(mediaEnv() ? [meetingsCheck] : []),
    ...(collabEnv() ? [whiteboardsCheck] : []),
    classesCheck,
  ];
}

export type SystemStatus = {
  checkedAt: string;
  overall: Exclude<ComponentState, "not_launched">;
  components: ComponentStatus[];
};

export function overallState(states: ComponentState[]): SystemStatus["overall"] {
  const live = states.filter((s) => s !== "not_launched");
  if (live.includes("down")) return "down";
  if (live.includes("degraded")) return "degraded";
  return "operational";
}

export async function getSystemStatus(checks: Check[] = serverChecks()): Promise<SystemStatus> {
  const live = await Promise.all(checks.map((c) => runCheck(c)));
  const done = new Set(checks.map((c) => c.id));
  const pending: ComponentStatus[] = notLaunchedHere()
    .filter((c) => !done.has(c.id))
    .map((c) => ({
      id: c.id,
      name: c.name,
      state: "not_launched",
      detail: `Not launched yet (${c.phase}).`,
    }));
  return {
    checkedAt: new Date().toISOString(),
    overall: overallState(live.map((c) => c.state)),
    components: [...live, ...pending],
  };
}
