import { drawBoard, svgHeaders } from "@/server/boards/draw";
import { boardAccessNow, MAX_PICTURE_BYTES } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { db } from "@/server/db";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>';

/** A small picture of a board, for lists. For people who may open the board, and nobody else. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id) || (await boardAccessNow(id, session.user.id)) === "none")
    return json({ error: "not_found" }, 404);
  const allowed = await consume(`picture:${session.user.id}`, 200, 600);
  const board = allowed
    ? await db().board.findFirst({
        where: { id, sizeBytes: { lte: MAX_PICTURE_BYTES } },
        select: { state: true },
      })
    : null;
  const state = board?.state;
  const svg = state ? await drawBoard(state) : null;
  return new Response(svg ?? EMPTY, {
    // The address changes with every change to the board.
    headers: svgHeaders(allowed ? "private, max-age=86400" : "no-store"),
  });
}
