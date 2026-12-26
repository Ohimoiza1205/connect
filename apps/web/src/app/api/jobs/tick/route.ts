import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { json } from "@/server/calls/http";
import { watchCalls } from "@/server/calls/history";
import { reconcileRooms } from "@/server/calls/live";
import { db } from "@/server/db";
import { giveOutWhatIsDue } from "@/server/classes/later";
import { sendWhatIsDue } from "@/server/messages/later";
import { drainEmails } from "@/server/email/outbox";
import { once, runReminders } from "@/server/jobs/reminders";
import { runAlerts } from "@/server/ops/alerts";
import { sendSignupDigest } from "@/server/ops/digest";
import { countCallMinute } from "@/server/ops/call-minutes";
import { JOB_HISTORY_DAYS, recordJob } from "@/server/ops/jobs";
import { eraseDueAccounts } from "@/server/privacy/deletion";
import { runRetention } from "@/server/privacy/retention";
import { buildLessons } from "@/server/replay/build";
import { scanStoredFiles } from "@/server/scan/service";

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
  const slot = Math.floor(now.getUTCMinutes() / 5);
  const results: Record<string, unknown> = {};
  let failed = 0;
  // Each job on its own: a failure in one never stops the rest. Ending access goes first because
  // it matters most, alerts last so they can report what went wrong above.
  const run = async (
    name: string,
    job: () => Promise<Record<string, unknown> | null>,
  ): Promise<boolean> => {
    try {
      results[name] = await recordJob(name, job);
      return true;
    } catch {
      failed++; // recordJob wrote down and logged why.
      results[name] = { failed: true };
      return false;
    }
  };
  // Hourly and daily jobs: a failed run gives its turn back, so the next minute tries again.
  const runOnce = async (key: string, name: string, job: Parameters<typeof run>[1]) => {
    if ((await once(key)) && !(await run(name, job))) {
      await db().reminderSent.deleteMany({ where: { key } });
    }
  };
  await run("access", async () => ({ disconnected: await reconcileRooms() }));
  await run("call_history", () => watchCalls(now));
  await run("call_minutes", async () => ({ minutes: await countCallMinute(now) }));
  await run("class_later", () => giveOutWhatIsDue(now));
  await run("message_later", () => sendWhatIsDue(now));
  await run("tick", () => runReminders(now));
  await run("lessons", () => buildLessons(now));
  await run("email", () => drainEmails());
  await run("erasure", async () => ({ erased: await eraseDueAccounts(now) }));
  await runOnce(`retention:${iso.slice(0, 13)}`, "retention", async () => {
    const removed = await runRetention(now);
    const jobRuns = await db().jobRun.deleteMany({
      where: {
        startedAt: { lt: new Date(now.getTime() - JOB_HISTORY_DAYS * 86_400_000) },
        // The last good backup is the one that matters when there has been none for weeks.
        name: { notIn: ["backup", "restore_check"] },
      },
    });
    return { ...removed, jobRuns: jobRuns.count };
  });
  await runOnce(`signup-digest:${iso.slice(0, 10)}`, "signup_digest", () => sendSignupDigest(now));
  // Last but one: it can take the longest, and it is only for files from before there was a scanner.
  await run("file_scan", () => scanStoredFiles());
  if (await once(`alerts:${iso.slice(0, 13)}:${slot}`)) await run("alerts", () => runAlerts(now));
  const flat = Object.assign({}, results.tick, results.erasure) as Record<string, unknown>;
  return json({ ok: failed === 0, ...flat, ...results }, failed === 0 ? 200 : 500);
}
