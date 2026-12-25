import { callerInMeeting } from "@/server/calls/caller";
import { moveToRoom } from "@/server/calls/breakouts";
import { json } from "@/server/calls/http";
import { currentBreakout, publicPermissions } from "@/server/calls/rules";
import { consume } from "@/server/rate";

/**
 * How things stand for this person. Asked after a break in the connection: what our server said to
 * the call meanwhile did not reach them. Changes nothing (POST, because only then does the browser say where
 * the question comes from).
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const { meeting, attendee } = r;
  return json({
    room: currentBreakout(meeting, attendee),
    permissions: publicPermissions(meeting),
    recording: meeting.recordingSince ? { by: meeting.recordingBy ?? "The host" } : null,
  });
}

/** Anyone in a breakout room can go back to the main room. Going to another room is up to the host. */
export async function DELETE(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  if (!(await consume(`room:${r.attendee.id}`, 20, 60))) return json({ error: "slow_down" }, 429);
  return json({ ok: await moveToRoom(r.meeting, r.attendee.id, null) });
}
