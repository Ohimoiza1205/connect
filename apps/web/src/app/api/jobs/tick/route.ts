import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { json } from "@/server/calls/http";
import { once, runReminders } from "@/server/jobs/reminders";
import { eraseDueAccounts } from "@/server/privacy/deletion";
import { runRetention } from "@/server/privacy/retention";

/**
 * Runs background jobs once (reminders, clean-up, account erasure every minute, retention once
 * an hour). Called every minute by `npm run worker` or
 * a scheduler, with the JOBS_SECRET as a bearer token. Without JOBS_SECRET it does not exist.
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
  const result = await runReminders(now);
  const erased = await eraseDueAccounts(now);
  const hour = now.toISOString().slice(0, 13);
  const retention = (await once(`retention:${hour}`)) ? await runRetention(now) : null;
  return json({ ok: true, ...result, erased, retention });
}
