import { connection } from "next/server";
import { serverEnv } from "@/lib/env";
import { allChecks, isReady } from "@/server/ops/health";
import { log } from "@/server/ops/log";

/**
 * Readiness for uptime monitors (Phase 17): each service's state only (ok, down, late or
 * not_configured), no counts, names or addresses. Answers 503 when the database is down, since
 * nothing works without it, and on the production server when background jobs have stopped. /api/health stays the plain liveness check.
 *
 * Results are reused for a few seconds, so a flood of requests to this public address cannot
 * turn into a flood of requests to the database, LiveKit and the sync server.
 */
const REUSE_MS = 5000;
let last: { at: number; checks: Awaited<ReturnType<typeof allChecks>> } | null = null;

export async function GET() {
  await connection();
  const now = Date.now();
  if (!last || now - last.at > REUSE_MS) last = { at: now, checks: await allChecks() };
  const checks = last.checks;
  const services = Object.fromEntries(Object.values(checks).map((c) => [c.name, c.state]));
  const ready = isReady(checks);
  if (!ready) log("error", "not_ready", services);
  return Response.json(
    {
      status: ready ? "ok" : "down",
      version: serverEnv().APP_VERSION,
      services,
      time: new Date().toISOString(),
    },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
