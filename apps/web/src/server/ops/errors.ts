import "server-only";
import { db } from "../db";
import { errorText, log } from "./log";

export type ServerError = { route: string; kind: string; name: string; digest: string | null };

/** Reported by browsers, so never mixed with what our own server saw (D-061). */
export const BROWSER = "browser";

/** Counted in memory and written together, so a storm of errors is not a storm of writes. */
const FLUSH_MS = 2_000;
/** Different errors remembered between two writes. More than this is one problem, not many. */
const MAX_KINDS = 100;

/** The newest code is the one people quote. A browser's report cannot push out the first one. */
const newer = (kind: string, old: string | null, now: string | null) =>
  kind === BROWSER ? (old ?? now) : (now ?? old);

const pending = new Map<string, ServerError & { count: number; hour: Date; lastAt: Date }>();
let timer: NodeJS.Timeout | null = null;

export function hourOf(d: Date): Date {
  return new Date(Math.floor(d.getTime() / 3_600_000) * 3_600_000);
}

export function countError(e: ServerError, now = new Date()): void {
  const hour = hourOf(now);
  const key = [hour.getTime(), e.route, e.kind, e.name].join("|");
  const seen = pending.get(key);
  if (seen) {
    seen.count++;
    seen.digest = newer(e.kind, seen.digest, e.digest);
    seen.lastAt = now;
  } else if (pending.size < MAX_KINDS) {
    pending.set(key, { ...e, count: 1, hour, lastAt: now });
  }
  timer ??= setTimeout(() => void flushErrors(), FLUSH_MS);
}

export async function flushErrors(): Promise<void> {
  timer = null;
  const rows = [...pending.values()];
  pending.clear();
  for (const { hour, route, kind, name, count, digest, lastAt } of rows) {
    try {
      await db().errorCount.upsert({
        where: { hour_route_kind_name: { hour, route, kind, name } },
        create: { hour, route, kind, name, count, digest, lastAt },
        update: {
          count: { increment: count },
          digest: kind === BROWSER ? undefined : (digest ?? undefined),
          lastAt,
        },
      });
    } catch (error) {
      // The database may be what is broken. The log line for each error was already written.
      log("warn", "error_count_failed", { error: errorText(error) });
      return;
    }
  }
}
