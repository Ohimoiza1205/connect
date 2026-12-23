import { meetingByCode } from "@/server/calls/attendees";
import { json, sameOrigin } from "@/server/calls/http";
import { missingFrom, remindMissing } from "@/server/calls/missing";
import { whoIsHere } from "@/server/calls/presence";
import { isMeetingCode } from "@/server/meetings/code";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

/** Who was asked is the host's to see, and nobody else's: not a co-host's either. */
async function hosted(code: string) {
  if (!isMeetingCode(code)) return null;
  const session = await getActiveSession();
  if (!session) return null;
  const meeting = await meetingByCode(code);
  return meeting?.hostId === session.user.id && meeting.status === "scheduled"
    ? { meeting, user: session.user }
    : null;
}

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const h = await hosted((await ctx.params).code);
  if (!h) return json({ error: "forbidden" }, 403);
  const missing = await missingFrom(h.meeting);
  return json({ missing: missing.map(({ id, name }) => ({ id, name })) });
}

/** Tell everyone who is missing that the host is waiting. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const h = await hosted((await ctx.params).code);
  if (!h) return json({ error: "forbidden" }, 403);
  // The email says that the host is there, so they have to be.
  if (!(await whoIsHere(h.meeting)).hostSide) return json({ error: "not_there" }, 409);
  if (
    !(await consume(`remind-missing:${h.meeting.id}`, 1, 600)) ||
    !(await consume(`remind-missing-day:${h.user.id}`, 20, 86_400))
  )
    return json({ error: "slow_down" }, 429);
  const told = await remindMissing(h.meeting, h.user);
  return told === null ? json({ error: "slow_down" }, 429) : json({ told });
}
