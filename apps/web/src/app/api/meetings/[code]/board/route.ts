import { z } from "zod";
import { audit } from "@/server/audit";
import { boardTicket } from "@/server/boards/collab";
import { meetingBoard, meetingBoardRole, setAttendeesCanDraw } from "@/server/boards/service";
import { readJson } from "@/server/body";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { takePensBack } from "@/server/calls/attendees";
import { rememberBoardOpen } from "@/server/calls/media";
import { canOnBoard } from "@/server/policy";

/** The meeting's whiteboard: a ticket for people admitted to the call (D-029). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const board = await meetingBoard(r.meeting);
  const role = meetingBoardRole(
    board,
    r.attendee.role as "host" | "cohost" | "participant" | "guest",
    r.attendee.drawAllowed,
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

const patch = z.union([
  z.object({ attendeesCanDraw: z.boolean() }),
  z.object({ open: z.boolean() }),
]);

/** Host and co-hosts: open the board for everyone, and let everyone draw or only the hosts. */
export async function PATCH(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  if (r.attendee.role !== "host" && r.attendee.role !== "cohost")
    return json({ error: "host_only" }, 403);
  const parsed = patch.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if ("open" in parsed.data) {
    await rememberBoardOpen(r.meeting.id, parsed.data.open);
    return json({ open: parsed.data.open });
  }
  const board = await meetingBoard(r.meeting);
  // "Everyone" and "only the hosts" both start from there: nobody keeps a pen from before.
  await takePensBack(r.meeting);
  await setAttendeesCanDraw(board.id, parsed.data.attendeesCanDraw);
  await audit("meeting_moderated", {
    actorId: r.session?.user.id ?? null,
    targetId: r.meeting.id,
    meta: { action: parsed.data.attendeesCanDraw ? "board_everyone_draws" : "board_host_only" },
  });
  return json({ attendeesCanDraw: parsed.data.attendeesCanDraw });
}
