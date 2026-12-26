import { z } from "zod";
import { readJson } from "@/server/body";
import { callerInMeeting } from "@/server/calls/caller";
import { connectionNews } from "@/server/calls/history";
import { json } from "@/server/calls/http";
import { consume } from "@/server/rate";

const body = z.object({
  joinMs: z.number().int().min(0).max(120_000).optional(),
  lost: z.number().int().min(0).max(50).default(0),
  weakSec: z.number().int().min(0).max(120).default(0),
  left: z.boolean().default(false),
});

/**
 * The browser says that it is connected, that it left, or that the connection was bad (D-100). Who
 * is in the call still comes from the video server: this only says when to look.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code, { lately: true });
  if ("error" in r) return r.error;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`connection:${r.attendee.id}`, 20, 60))) {
    return json({ error: "slow_down" }, 429);
  }
  if (r.meeting.kind !== "practice") {
    await connectionNews(r.meeting.id, r.attendee.id, parsed.data, req.headers.get("user-agent"));
  }
  return json({ ok: true });
}
