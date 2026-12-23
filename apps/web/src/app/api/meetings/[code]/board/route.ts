import { cookies } from "next/headers";
import { z } from "zod";
import { audit } from "@/server/audit";
import { boardTicket } from "@/server/boards/collab";
import { meetingBoard, meetingBoardRole, setAttendeesCanDraw } from "@/server/boards/service";
import { admittedAttendee, meetingByCode } from "@/server/calls/attendees";
import { readJson } from "@/server/body";
import { guestCookieName, json, sameOrigin } from "@/server/calls/http";
import { meetingIsOpen } from "@/server/calls/rules";
import { isMeetingCode } from "@/server/meetings/code";
import { canOnBoard } from "@/server/policy";
import { destinationFor, getSession } from "@/server/session";

async function load(req: Request, code: string) {
  if (!sameOrigin(req)) return { error: json({ error: "bad_origin" }, 403) };
  if (!isMeetingCode(code)) return { error: json({ error: "not_found" }, 404) };
  const session = await getSession();
  if (session && destinationFor(session.user)) {
    return { error: json({ error: "account_not_ready" }, 403) };
  }
  const meeting = await meetingByCode(code);
  if (!meeting || !meetingIsOpen(meeting)) return { error: json({ error: "not_found" }, 404) };
  const jar = await cookies();
  const attendee = await admittedAttendee(
    meeting,
    session?.user ?? null,
    jar.get(guestCookieName(meeting.id))?.value,
  );
  if (!attendee) return { error: json({ error: "not_in_call" }, 403) };
  return { meeting, attendee, session };
}

/** The meeting's whiteboard: a ticket for people admitted to the call (D-029). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await load(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const board = await meetingBoard(r.meeting);
  const role = meetingBoardRole(
    board,
    r.attendee.role as "host" | "cohost" | "participant" | "guest",
  );
  if (!role) return json({ error: "not_in_call" }, 403);
  const canDraw = canOnBoard({ role, viewersCanExport: true }, "draw").allowed;
  const ticket = boardTicket({
    boardId: board.id,
    subject: r.attendee.userId ?? `guest:${r.attendee.id}`,
    name: r.attendee.displayName + (r.attendee.role === "guest" ? " (Guest)" : ""),
    canDraw,
  });
  return json({
    ...ticket,
    boardId: board.id,
    isHost: r.attendee.role === "host" || r.attendee.role === "cohost",
    attendeesCanDraw: board.attendeesCanDraw,
  });
}

const patch = z.object({ attendeesCanDraw: z.boolean() });

/** Host and co-hosts: let everyone draw, or only the hosts. */
export async function PATCH(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await load(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  if (r.attendee.role !== "host" && r.attendee.role !== "cohost")
    return json({ error: "host_only" }, 403);
  const parsed = patch.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const board = await meetingBoard(r.meeting);
  await setAttendeesCanDraw(board.id, parsed.data.attendeesCanDraw);
  await audit("meeting_moderated", {
    actorId: r.session?.user.id ?? null,
    targetId: r.meeting.id,
    meta: { action: parsed.data.attendeesCanDraw ? "board_everyone_draws" : "board_host_only" },
  });
  return json({ attendeesCanDraw: parsed.data.attendeesCanDraw });
}
