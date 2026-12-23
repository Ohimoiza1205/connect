import { z } from "zod";
import { readJson } from "@/server/body";
import { handFromRoom } from "@/server/calls/breakouts";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { consume } from "@/server/rate";

const body = z.object({ up: z.boolean() });

/**
 * A hand raised in a breakout room, told to the hosts wherever they are. In the main room hands go
 * straight from person to person and never pass through here.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`hand:${r.attendee.id}`, 20, 60))) return json({ error: "slow_down" }, 429);
  return json({ ok: await handFromRoom(r.meeting, r.attendee, parsed.data.up) });
}
