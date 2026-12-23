import { z } from "zod";
import { readJson } from "@/server/body";
import { effectiveRole, isModerator } from "@/server/calls/rules";
import { handFromRoom, lowerRoomHand } from "@/server/calls/breakouts";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { consume } from "@/server/rate";

const body = z.object({ up: z.boolean(), id: z.uuid().optional() });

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
  const { up, id } = parsed.data;
  if (id) {
    // Somebody else's hand: a host can only put it down.
    if (up || !isModerator(effectiveRole(r.meeting, r.attendee)))
      return json({ error: "forbidden" }, 403);
    return json({ ok: await lowerRoomHand(r.meeting, id) });
  }
  return json({ ok: await handFromRoom(r.meeting, r.attendee, up) });
}
