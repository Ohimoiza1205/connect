import { yjsToElements, type YElement } from "@connect/whiteboard-sync";
import * as Y from "yjs";
import { boardPicture, type DrawnElement } from "@/server/boards/picture";
import { boardAccessNow } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { db } from "@/server/db";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

/** Bigger boards (many photos or PDF pages) show without a picture. */
const MAX_BYTES = 1.5 * 1024 * 1024;
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>';

/** Drawing keeps the whole server busy while it lasts, so one is drawn at a time. */
let drawing: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => T): Promise<T> {
  const mine = drawing.then(() => new Promise<void>((next) => setImmediate(next))).then(work);
  drawing = mine.catch(() => undefined);
  return mine;
}

function draw(state: Uint8Array): string | null {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    return boardPicture(
      yjsToElements(doc.getArray<YElement>("elements")) as unknown as DrawnElement[],
      Object.fromEntries(doc.getMap<{ dataURL?: string }>("assets").entries()),
    );
  } catch {
    return null; // Odd data in a board: the list shows it without a picture.
  } finally {
    doc.destroy();
  }
}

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
        where: { id, sizeBytes: { lte: MAX_BYTES } },
        select: { state: true },
      })
    : null;
  const state = board?.state;
  const svg = state ? await inTurn(() => draw(state)) : null;
  return new Response(svg ?? EMPTY, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // The address changes with every change to the board.
      "Cache-Control": allowed ? "private, max-age=86400" : "no-store",
      "Content-Security-Policy": "default-src 'none'; img-src data:; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
