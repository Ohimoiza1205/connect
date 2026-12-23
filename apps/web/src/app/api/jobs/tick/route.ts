import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { json } from "@/server/calls/http";
import { reconcileRooms } from "@/server/calls/live";
import { db } from "@/server/db";
import { once, runReminders } from "@/server/jobs/reminders";
import { runAlerts } from "@/server/ops/alerts";
import { sendSignupDigest } from "@/server/ops/digest";
import { JOB_HISTORY_DAYS, recordJob } from "@/server/ops/jobs";
import { eraseDueAccounts } from "@/server/privacy/deletion";
import { runRetention } from "@/server/privacy/retention";

/**
 * Runs background jobs once: reminders, clean-up and account erasure every minute, alerts every
 * five minutes, retention once an hour and the sign-up summary once a day. Each run is recorded
 * for Admin (Phase 17). Called every minute by `npm run worker` or a scheduler, with the
 * JOBS_SECRET as a bearer token. Without JOBS_SECRET it does not exist.
 */
export async function POST(req: Request) {
  const secret = serverEnv().JOBS_SECRET;
  if (!secret) return json({ error: "Not found." }, 404);
  const given = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  const want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return json({ error: "forbidden" }, 403);
  }
  const now = new Date();
  const iso = now.toISOString();
  const tick = await recordJob("tick", async () => {
    const reminders = await runReminders(now);
    const erased = await eraseDueAccounts(now);
    const disconnected = await reconcileRooms();
    return { ...reminders, erased, disconnected };
  });
  const slot = Math.floor(now.getUTCMinutes() / 5);
  const alerts = (await once(`alerts:${iso.slice(0, 13)}:${slot}`))
    ? await recordJob("alerts", () => runAlerts(now))
    : null;
  const retention = (await once(`retention:${iso.slice(0, 13)}`))
    ? await recordJob("retention", async () => {
        const removed = await runRetention(now);
        const jobRuns = await db().jobRun.deleteMany({
          where: { startedAt: { lt: new Date(now.getTime() - JOB_HISTORY_DAYS * 86_400_000) } },
        });
        return { ...removed, jobRuns: jobRuns.count };
      })
    : null;
  const digest = (await once(`signup-digest:${iso.slice(0, 10)}`))
    ? await recordJob("signup_digest", () => sendSignupDigest(now))
    : null;
  return json({ ok: true, ...tick, alerts, retention, digest });
}
