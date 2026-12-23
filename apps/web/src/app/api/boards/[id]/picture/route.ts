import { yjsToElements, type YElement } from "@connect/whiteboard-sync";
import * as Y from "yjs";
import { boardPicture, type DrawnElement } from "@/server/boards/picture";
import { boardAccessNow } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { db } from "@/server/db";
import { getActiveSession } from "@/server/session";

/** Bigger boards (many photos or PDF pages) show without a picture. */
const MAX_BYTES = 6 * 1024 * 1024;
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>';

/** A small picture of a board, for lists. For people who may open the board, and nobody else. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id) || (await boardAccessNow(id, session.user.id)) === "none")
    return json({ error: "not_found" }, 404);
  const board = await db().board.findFirst({
    where: { id, sizeBytes: { lte: MAX_BYTES } },
    select: { state: true },
  });
  let svg: string | null = null;
  if (board?.state) {
    const doc = new Y.Doc();
    try {
      Y.applyUpdate(doc, board.state);
      svg = boardPicture(
        yjsToElements(doc.getArray<YElement>("elements")) as unknown as DrawnElement[],
        Object.fromEntries(doc.getMap<{ dataURL?: string }>("assets").entries()),
      );
    } finally {
      doc.destroy();
    }
  }
  return new Response(svg ?? EMPTY, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // The address changes with every change to the board.
      "Cache-Control": "private, max-age=86400",
      "Content-Security-Policy": "default-src 'none'; img-src data:; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
