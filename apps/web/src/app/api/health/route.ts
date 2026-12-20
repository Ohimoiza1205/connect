import { connection } from "next/server";
import { serverEnv } from "@/lib/env";

/**
 * Liveness check for uptime monitoring and the status page (Phase 17).
 * Reports only non-sensitive facts. Dependency checks (database, cache) are added in the
 * phases that introduce them.
 */
export async function GET() {
  await connection(); // always answer at request time, never from a build-time snapshot
  const env = serverEnv();
  return Response.json(
    { status: "ok", version: env.APP_VERSION, time: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
