import { z } from "zod";
import { audit } from "@/server/audit";
import { readJson } from "@/server/body";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { db } from "@/server/db";
import { REPORT_REASONS } from "@/server/messages/rules";
import { consume } from "@/server/rate";
import { blockPerson } from "@/server/safety/block";
import { fileReport, TITLED_BY_REPORTER } from "@/server/safety/report";

const body = z.object({
  /** The person's place in this meeting. */
  who: z.uuid(),
  reason: z.string().refine((r) => Object.hasOwn(REPORT_REASONS, r)),
  details: z.string().trim().max(2000).default(""),
  block: z.boolean().default(false),
});

/** Report someone from inside a call, with or without an account (COM-05, D-063). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code, { lately: true });
  if ("error" in r) return r.error;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { who, reason, details, block } = parsed.data;
  // Also someone who just left or was removed. Not someone who only waited in the lobby.
  const target = await db().meetingAttendee.findFirst({
    where: {
      id: who,
      meetingId: r.meeting.id,
      state: { in: ["admitted", "ended", "removed", "ask"] },
      NOT: { id: r.attendee.id },
    },
    select: { userId: true, displayName: true },
  });
  if (!target) return json({ error: "not_found" }, 404);
  const me = r.attendee.userId;
  if (!(await consume(`report:${me ?? r.attendee.id}`, 10, 3600)))
    return json({ error: "slow_down" }, 429);
  // Guests can come back under a new name, so a meeting has a limit of its own for them. It never
  // stops a guest's first report: two people sending many would silence everyone else.
  if (
    !me &&
    !(await consume(`report-first:${r.attendee.id}`, 1, 3600)) &&
    !(await consume(`report-guests:${r.meeting.id}`, 20, 3600))
  )
    return json({ error: "slow_down" }, 429);
  await fileReport({
    reporter: me ? { userId: me } : { guest: r.attendee.displayName },
    target: target.userId ? { userId: target.userId } : { guest: target.displayName },
    place:
      r.meeting.kind === "call"
        ? "A call"
        : `Meeting: ${r.meeting.title}${me === r.meeting.hostId ? TITLED_BY_REPORTER : ""}`,
    reason,
    details: details || null,
    includeMessages: false,
  });
  if (block && me && target.userId) await blockPerson(me, target.userId, true);
  await audit("user_reported", {
    actorId: me ?? undefined,
    targetId: target.userId ?? undefined,
    headers: req.headers,
  });
  return json({ ok: true });
}
