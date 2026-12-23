import { headers } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import { admittedAttendee, meetingByCode, moderatorRole } from "@/server/calls/attendees";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { startRecording, stopRecording } from "@/server/calls/recording";
import { meetingIsOpen } from "@/server/calls/rules";
import { isMeetingCode } from "@/server/meetings/code";
import { getActiveSession } from "@/server/session";

const body = z.object({ action: z.enum(["start", "stop"]) });

/**
 * Start or stop a recording notice (REC-01, REC-03). Hosts and co-hosts only. The browser
 * records only after "start" succeeds, so nobody can record without everyone being told.
 * "stop" also arrives as a beacon when the recorder closes the page.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const { code } = await ctx.params;
  const session = await getActiveSession();
  if (!session || !isMeetingCode(code)) return json({ error: "forbidden" }, 403);
  const meeting = await meetingByCode(code);
  if (!meeting || !meetingIsOpen(meeting)) return json({ error: "forbidden" }, 403);
  const role = await moderatorRole(meeting, session.user.id);
  const me = role ? await admittedAttendee(meeting, session.user) : null;
  if (!me) return json({ error: "forbidden" }, 403);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  if (parsed.data.action === "start") {
    const result = await startRecording(meeting, me);
    if (result === "busy") return json({ error: "already_recording" }, 409);
  } else {
    if (!meeting.recordingSince) return json({ ok: true });
    await stopRecording(meeting);
  }
  await audit("meeting_moderated", {
    actorId: session.user.id,
    targetId: meeting.id,
    headers: await headers(),
    meta: { action: parsed.data.action === "start" ? "recording_started" : "recording_stopped" },
  });
  return json({ ok: true });
}
