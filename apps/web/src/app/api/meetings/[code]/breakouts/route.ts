import { headers } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import { meetingByCode, moderatorRole } from "@/server/calls/attendees";
import {
  breakoutStatus,
  broadcast,
  closeBreakouts,
  moveToRoom,
  openBreakouts,
} from "@/server/calls/breakouts";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { MAX_BREAKOUTS, MAX_BREAKOUT_MINUTES } from "@/server/calls/rules";
import { db } from "@/server/db";
import { isMeetingCode } from "@/server/meetings/code";
import { getActiveSession } from "@/server/session";

/** Hosts and co-hosts only (HOST-06). */
async function load(code: string) {
  if (!isMeetingCode(code)) return null;
  const session = await getActiveSession();
  if (!session) return null;
  const meeting = await meetingByCode(code);
  if (!meeting || meeting.status !== "scheduled") return null;
  const role = await moderatorRole(meeting, session.user.id);
  return role ? { meeting, session } : null;
}

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await load((await ctx.params).code);
  if (!r) return json({ error: "forbidden" }, 403);
  return json(await breakoutStatus(r.meeting));
}

const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("open"),
    count: z.number().int().min(1).max(MAX_BREAKOUTS),
    minutes: z.number().int().min(1).max(MAX_BREAKOUT_MINUTES).nullable(),
    assign: z.enum(["auto", "manual"]),
  }),
  z.object({ action: z.literal("close") }),
  z.object({
    action: z.literal("move"),
    identity: z.uuid(),
    to: z.number().int().min(1).max(MAX_BREAKOUTS).nullable(),
  }),
  /** A host or co-host goes to a room (or back) themselves. */
  z.object({
    action: z.literal("join"),
    to: z.number().int().min(1).max(MAX_BREAKOUTS).nullable(),
  }),
  z.object({ action: z.literal("broadcast"), text: z.string().min(1).max(300) }),
]);

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await load((await ctx.params).code);
  if (!r) return json({ error: "forbidden" }, 403);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const b = parsed.data;
  const { meeting, session } = r;
  let ok = true;
  switch (b.action) {
    case "open":
      await openBreakouts(meeting, b);
      break;
    case "close":
      await closeBreakouts(meeting);
      break;
    case "move":
      ok = await moveToRoom(meeting, b.identity, b.to);
      break;
    case "join": {
      const me = await db().meetingAttendee.findUnique({
        where: { meetingId_userId: { meetingId: meeting.id, userId: session.user.id } },
        select: { id: true },
      });
      ok = me ? await moveToRoom(meeting, me.id, b.to) : false;
      break;
    }
    case "broadcast":
      ok = await broadcast(meeting, session.user.name, b.text);
      break;
  }
  if (ok && (b.action === "open" || b.action === "close")) {
    await audit("meeting_moderated", {
      actorId: session.user.id,
      targetId: meeting.id,
      headers: await headers(),
      meta: { action: b.action === "open" ? "breakouts_opened" : "breakouts_closed" },
    });
  }
  return json({ ok });
}
