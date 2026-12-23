import { callerInMeeting } from "@/server/calls/caller";
import { moveToRoom } from "@/server/calls/breakouts";
import { json } from "@/server/calls/http";
import { consume } from "@/server/rate";

/** Anyone in a breakout room can go back to the main room. Going to another room is up to the host. */
export async function DELETE(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  if (!(await consume(`room:${r.attendee.id}`, 20, 60))) return json({ error: "slow_down" }, 429);
  return json({ ok: await moveToRoom(r.meeting, r.attendee.id, null) });
}
