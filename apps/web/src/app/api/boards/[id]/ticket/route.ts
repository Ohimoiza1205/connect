import { boardTicket } from "@/server/boards/collab";
import { openBoard } from "@/server/boards/service";
import { json, sameOrigin } from "@/server/calls/http";
import { canOnBoard } from "@/server/policy";
import { getActiveSession } from "@/server/session";

/** A short-lived ticket for the whiteboard sync server (D-029). Asked again on every reconnect. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id } = await ctx.params;
  const opened = await openBoard(id, session.user);
  if (!opened) return json({ error: "not_found" }, 404);
  const canDraw = canOnBoard(
    { role: opened.role, viewersCanExport: true, locked: opened.locked },
    "draw",
  ).allowed;
  return json(
    boardTicket({ boardId: id, subject: session.user.id, name: session.user.name, canDraw }),
  );
}
