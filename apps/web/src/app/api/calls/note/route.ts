import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { leaveNote } from "@/server/direct-calls/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const body = z.object({ meeting: z.uuid(), text: z.string().trim().min(1).max(500) });

/** A few words for someone who did not answer: an ordinary direct message, sent from the call. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`call-note:${session.user.id}`, 20, 600)))
    return json({ error: "slow_down" }, 429);
  return (await leaveNote(parsed.data.meeting, session.user, parsed.data.text))
    ? json({ ok: true })
    : json({ error: "not_found" }, 404);
}
