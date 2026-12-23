import { headers } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import {
  HOST_ONLY,
  MODERATE_ACTIONS,
  meetingByCode,
  moderate,
  moderatorRole,
} from "@/server/calls/attendees";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { isMeetingCode } from "@/server/meetings/code";
import { getActiveSession } from "@/server/session";

const body = z.object({
  action: z.enum(MODERATE_ACTIONS),
  identity: z.uuid().optional(),
  trackSid: z.string().max(64).optional(),
});

/** Actions written to the audit log; muting and stopping video happen too often to matter. */
const AUDITED = new Set<string>([
  "remove",
  "end",
  "lock",
  "share_host",
  "share_everyone",
  "stop_share",
  "chat_off",
  "chat_on",
  "unmute_off",
  "unmute_on",
  "camera_off",
  "camera_on",
  "cohost",
  "uncohost",
]);

/**
 * Host controls (HOST-01 to HOST-05, SHARE-04). Hosts and co-hosts may use them; ending the
 * meeting and choosing co-hosts stay with the host. Checked on the server on every call.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const { code } = await ctx.params;
  const session = await getActiveSession();
  if (!session || !isMeetingCode(code)) return json({ error: "forbidden" }, 403);
  const meeting = await meetingByCode(code);
  const role = meeting ? await moderatorRole(meeting, session.user.id) : null;
  if (!meeting || !role) return json({ error: "forbidden" }, 403);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { action, identity, trackSid } = parsed.data;
  if (role !== "host" && HOST_ONLY.includes(action)) return json({ error: "host_only" }, 403);
  const ok = await moderate(meeting, action, identity ? { identity, trackSid } : undefined);
  if (ok && AUDITED.has(action)) {
    await audit("meeting_moderated", {
      actorId: session.user.id,
      targetId: meeting.id,
      headers: await headers(),
      meta: { action, ...(role === "cohost" ? { by: "cohost" } : {}) },
    });
  }
  return json({ ok });
}
