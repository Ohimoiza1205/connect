import { drawBoard, svgHeaders } from "@/server/boards/draw";
import { boardAccessNow, MAX_PICTURE_BYTES } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { db } from "@/server/db";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>';

/** A picture to read from, with the photos on the board: `?full`. Nothing keeps a copy of it. */
const MAX_FULL_BYTES = 15 * 1024 * 1024;

/** A small picture of a board, for lists. For people who may open the board, and nobody else. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id) || (await boardAccessNow(id, session.user.id)) === "none")
    return json({ error: "not_found" }, 404);
  const full = new URL(req.url).searchParams.has("full");
  const allowed = await consume(`picture${full ? "-full" : ""}:${session.user.id}`, 200, 600);
  const board = allowed
    ? await db().board.findFirst({
        where: { id, sizeBytes: { lte: full ? MAX_FULL_BYTES : MAX_PICTURE_BYTES } },
        select: { state: true },
      })
    : null;
  const state = board?.state;
  const svg = state ? await drawBoard(state, full) : null;
  if (full && !svg) return json({ error: "no_picture" }, 404);
  return new Response(svg ?? EMPTY, {
    // The address changes with every change to the board.
    headers: svgHeaders(allowed && !full ? "private, max-age=86400" : "no-store"),
  });
}
