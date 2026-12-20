import { serverEnv } from "@/lib/env";

/**
 * System status (WEB-04): every component's state comes from a real check run at request time,
 * or is declared "not launched" because the component does not exist yet. Never hard-code
 * "operational". Add a check here when a phase adds a service (database in 05, media in 08...).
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

/** Components that do not exist yet. Move each to `liveChecks` in the phase that ships it. */
export const notLaunched: { id: string; name: string; phase: string }[] = [
  { id: "meetings", name: "Meetings", phase: "later stage" },
  { id: "whiteboards", name: "Whiteboards", phase: "later stage" },
  { id: "classes", name: "Classes and assignments", phase: "later stage" },
];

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

export async function getSystemStatus(checks: Check[] = liveChecks): Promise<SystemStatus> {
  const live = await Promise.all(checks.map((c) => runCheck(c)));
  const pending: ComponentStatus[] = notLaunched.map((c) => ({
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
