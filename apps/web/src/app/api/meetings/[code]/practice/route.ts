import { z } from "zod";
import { readJson } from "@/server/body";
import { meetingByCode } from "@/server/calls/attendees";
import { json, sameOrigin } from "@/server/calls/http";
import { endPractice, studentKnocks, studentPass } from "@/server/calls/practice";
import { isMeetingCode } from "@/server/meetings/code";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const body = z.object({ do: z.enum(["knock", "enter", "end"]) });

/** The practice student of a practice call (D-095). Only for its host, and only in such a call. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const { code } = await ctx.params;
  const session = isMeetingCode(code) ? await getActiveSession() : null;
  const meeting = session ? await meetingByCode(code) : null;
  if (!session || meeting?.kind !== "practice" || meeting.hostId !== session.user.id)
    return json({ error: "forbidden" }, 403);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (parsed.data.do === "end") {
    await endPractice(meeting);
    return json({ ok: true });
  }
  if (meeting.status !== "scheduled") return json({ state: "gone" });
  if (!(await consume(`practice:${meeting.id}`, 200, 600)))
    return json({ error: "slow_down" }, 429);
  if (parsed.data.do === "knock") {
    await studentKnocks(meeting.id);
    return json({ state: "waiting" });
  }
  return json(await studentPass(meeting.id));
}
