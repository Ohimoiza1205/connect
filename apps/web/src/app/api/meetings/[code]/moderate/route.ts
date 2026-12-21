import { headers } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import { meetingByCode, moderate } from "@/server/calls/attendees";
import { json, sameOrigin } from "@/server/calls/http";
import { isMeetingCode } from "@/server/meetings/code";
import { getSession } from "@/server/session";

const body = z.object({
  action: z.enum([
    "mute",
    "remove",
    "lock",
    "unlock",
    "end",
    "share_everyone",
    "share_host",
    "stop_share",
  ]),
  identity: z.uuid().optional(),
  trackSid: z.string().max(64).optional(),
});

/** Host controls (HOST-01 to HOST-04, SHARE-04). Checked on the server on every call. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const { code } = await ctx.params;
  const session = await getSession();
  if (!session || !isMeetingCode(code)) return json({ error: "forbidden" }, 403);
  const meeting = await meetingByCode(code);
  if (!meeting || meeting.hostId !== session.user.id) return json({ error: "forbidden" }, 403);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { action, identity, trackSid } = parsed.data;
  const ok = await moderate(meeting, action, identity ? { identity, trackSid } : undefined);
  const audited = ["remove", "end", "lock", "share_host", "share_everyone", "stop_share"];
  if (ok && audited.includes(action)) {
    await audit("meeting_moderated", {
      actorId: session.user.id,
      targetId: meeting.id,
      headers: await headers(),
      meta: { action },
    });
  }
  return json({ ok });
}
