// Background worker for local development and simple hosting (Phase 13).
//
//   npm run worker -w @connect/web
//
// Every minute it asks the app to run its jobs (reminders before meetings and due work, and
// clean-up). It needs JOBS_SECRET and WEB_INTERNAL_URL (or else APP_URL), the same
// values the app uses.
import { writeFile } from "node:fs/promises";
import path from "node:path";

try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", ".env.local"));
} catch {
  // Variables may come from the environment instead.
}
const { JOBS_SECRET, WORKER_ALIVE_FILE } = process.env;
// Straight to the app where possible, so that jobs also run while the public address is away.
const APP = process.env.WEB_INTERNAL_URL || process.env.APP_URL || "http://localhost:3000";
if (!JOBS_SECRET) {
  console.error("JOBS_SECRET is not set. See docs/DEVELOPMENT.md.");
  process.exit(1);
}
const every = Number(process.env.WORKER_INTERVAL_MS ?? 60_000);
/** Longer than any run should take. Without it, one hung request would stop all jobs for good. */
const TIMEOUT_MS = 4 * 60_000;

const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop.abort());

async function tick() {
  try {
    const res = await fetch(new URL("/api/jobs/tick", APP), {
      method: "POST",
      headers: { authorization: `Bearer ${JOBS_SECRET}` },
      signal: AbortSignal.any([stop.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) console.error(`worker: ${res.status}`, JSON.stringify(body));
    else if (body.meetings || body.due) console.log("worker:", JSON.stringify(body));
    // The container's health check looks at how old this file is.
    if (WORKER_ALIVE_FILE) await writeFile(WORKER_ALIVE_FILE, new Date().toISOString());
  } catch (e) {
    if (!stop.signal.aborted) {
      console.error("worker: the app is not reachable", e instanceof Error ? e.message : e);
    }
  }
}

if (process.argv.includes("--once")) {
  await tick();
} else {
  // One run after another, never two at once: a slow run delays the next instead of piling up.
  while (!stop.signal.aborted) {
    const started = Date.now();
    await tick();
    const rest = Math.max(1_000, every - (Date.now() - started));
    await new Promise((done) => {
      const timer = setTimeout(done, rest);
      stop.signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true });
    });
  }
}
