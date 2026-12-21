// Background worker for local development and simple hosting (Phase 13).
//
//   npm run worker -w @connect/web
//
// Every minute it asks the app to run its jobs (reminders before meetings and due work, and
// clean-up). It needs APP_URL and JOBS_SECRET, the same values the app uses.
import path from "node:path";

try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", ".env.local"));
} catch {
  // Variables may come from the environment instead.
}
const { APP_URL = "http://localhost:3000", JOBS_SECRET } = process.env;
if (!JOBS_SECRET) {
  console.error("JOBS_SECRET is not set. See docs/DEVELOPMENT.md.");
  process.exit(1);
}
const every = Number(process.env.WORKER_INTERVAL_MS ?? 60_000);

async function tick() {
  try {
    const res = await fetch(new URL("/api/jobs/tick", APP_URL), {
      method: "POST",
      headers: { authorization: `Bearer ${JOBS_SECRET}` },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) console.error(`worker: ${res.status}`, body);
    else if (body.meetings || body.due) console.log("worker:", body);
  } catch (e) {
    console.error("worker: the app is not reachable", e instanceof Error ? e.message : e);
  }
}

await tick();
if (!process.argv.includes("--once")) setInterval(tick, every);
