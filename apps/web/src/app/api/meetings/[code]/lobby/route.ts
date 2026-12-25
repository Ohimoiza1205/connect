import { z } from "zod";
import { decideLobby, lobbyList, meetingByCode, moderatorRole } from "@/server/calls/attendees";
import { readJson } from "@/server/body";
import { closeBreakouts, handsInRooms } from "@/server/calls/breakouts";
import { sawLive } from "@/server/calls/session";
import { json, sameOrigin } from "@/server/calls/http";
import { isMeetingCode } from "@/server/meetings/code";
import { getActiveSession } from "@/server/session";

/** The host and co-hosts manage the lobby (USER_ROLES: admit from waiting room). */
async function hostMeeting(code: string) {
  if (!isMeetingCode(code)) return null;
  const session = await getActiveSession();
  if (!session) return null;
  const meeting = await meetingByCode(code);
  if (!meeting || !(await moderatorRole(meeting, session.user.id))) return null;
  return meeting;
}

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const meeting = await hostMeeting((await ctx.params).code);
  if (!meeting) return json({ error: "forbidden" }, 403);
  // Asked every few seconds by a host in the call: it is still going on, worker or no worker.
  // On time, without waiting for the worker's next minute.
  if (meeting.breakoutCount > 0 && meeting.breakoutEndsAt && meeting.breakoutEndsAt <= new Date()) {
    await closeBreakouts(meeting);
    meeting.breakoutCount = 0;
  }
  const [waiting, hands] = await Promise.all([
    lobbyList(meeting.id),
    handsInRooms(meeting),
    sawLive(meeting.id),
  ]);
  return json({ waiting, hands, locked: meeting.locked, rooms: meeting.breakoutCount });
}

const decision = z.object({
  attendeeId: z.union([z.uuid(), z.literal("all")]),
  admit: z.boolean(),
});

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const meeting = await hostMeeting((await ctx.params).code);
  if (!meeting) return json({ error: "forbidden" }, 403);
  const parsed = decision.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  await decideLobby(meeting.id, parsed.data.attendeeId, parsed.data.admit);
  return json({ ok: true });
}
