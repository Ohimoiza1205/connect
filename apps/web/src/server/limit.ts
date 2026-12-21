import "server-only";

/**
 * A small in-memory limiter for actions that could be used to guess things (class codes).
 * Per server process: enough for one instance. ARCHITECTURE.md plans Redis-backed limits for
 * when more than one instance runs.
 */
const hits = new Map<string, number[]>();

export function tooMany(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 50_000) hits.clear();
  return false;
}
