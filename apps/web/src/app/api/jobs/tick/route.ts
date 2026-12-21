import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { json } from "@/server/calls/http";
import { runReminders } from "@/server/jobs/reminders";

/**
 * Runs background jobs once (reminders, clean-up). Called every minute by `npm run worker` or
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
  const result = await runReminders();
  return json({ ok: true, ...result });
}
