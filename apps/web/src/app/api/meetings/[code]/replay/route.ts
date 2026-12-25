import { headers } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import { readJson } from "@/server/body";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { holdLesson, startLesson, stopRecording } from "@/server/calls/recording";
import { isModerator } from "@/server/calls/rules";
import { db } from "@/server/db";
import { consume } from "@/server/rate";
import { addWords, hasRoomForLesson, markNow, setVoice } from "@/server/replay/live";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["start", "stop", "pause", "resume", "mark"]) }),
  z.object({ action: z.literal("voice"), on: z.boolean() }),
  z.object({ action: z.literal("words"), text: z.string().trim().min(1).max(500) }),
]);

/**
 * Keeping a lesson for a replay (D-096), from inside the call. Starting and stopping is for hosts
 * and co-hosts who are 18 or over. Everyone else decides about their own voice only, and nobody
 * under 18, and no guest, can have theirs kept at all.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const { meeting, attendee, session } = r;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!session) return json({ error: "forbidden" }, 403);
  const userId = session.user.id;
  const what = parsed.data;
  if (what.action === "mark") {
    if (!(await consume(`replay-mark:${userId}`, 60, 600)))
      return json({ error: "slow_down" }, 429);
    return json({ ok: await markNow(meeting.id, userId) });
  }

  const me = await db().user.findUniqueOrThrow({
    where: { id: userId },
    select: { isMinor: true },
  });
  if (me.isMinor) return json({ error: "adults_only" }, 403);
  if (what.action === "words") {
    if (!(await consume(`replay-words:${userId}`, 120, 60)))
      return json({ error: "slow_down" }, 429);
    await addWords(meeting.id, userId, what.text);
    return json({ ok: true });
  }
  if (what.action === "voice") {
    if (!(await consume(`replay-voice:${userId}`, 30, 600)))
      return json({ error: "slow_down" }, 429);
    const answer = await setVoice(meeting, { attendeeId: attendee.id, userId }, what.on);
    if (typeof answer === "string") return json({ error: answer }, 409);
    return json(answer);
  }

  // A direct call and a practice call are not lessons.
  if (what.action === "pause" || what.action === "resume") {
    if (!(await consume(`replay-pause:${userId}`, 60, 600)))
      return json({ error: "slow_down" }, 429);
    const at = await holdLesson(meeting, userId, what.action === "pause");
    return at ? json(at) : json({ error: "not_done" }, 409);
  }
  if (!isModerator(attendee.role) || meeting.kind === "call" || meeting.kind === "practice")
    return json({ error: "forbidden" }, 403);
  const log = async (action: string) =>
    audit("meeting_moderated", {
      actorId: userId,
      targetId: meeting.id,
      headers: await headers(),
      meta: { action },
    });
  if (what.action === "stop") {
    if (meeting.recordingSince) {
      await stopRecording(meeting);
      await log("lesson_stopped");
    }
    return json({ ok: true });
  }
  if (!(await consume(`replay-start:${userId}`, 30, 3600)))
    return json({ error: "slow_down" }, 429);
  if (!(await hasRoomForLesson(userId))) return json({ error: "no_space" }, 409);
  const mine = await startLesson(meeting, { ...attendee, userId });
  if (mine === "busy") return json({ error: "already_recording" }, 409);
  await log("lesson_started");
  return json(mine);
}
