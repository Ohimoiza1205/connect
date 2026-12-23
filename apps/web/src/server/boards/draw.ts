import "server-only";
import { yjsToElements, type YElement } from "@connect/whiteboard-sync";
import * as Y from "yjs";
import { boardPicture, type DrawnElement } from "./picture";

/** Drawing keeps the whole server busy while it lasts, so one is drawn at a time. */
let drawing: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => T): Promise<T> {
  const mine = drawing.then(() => new Promise<void>((next) => setImmediate(next))).then(work);
  drawing = mine.catch(() => undefined);
  return mine;
}

/** The picture of a saved board, or null when there is nothing on it. */
export function drawBoard(state: Uint8Array, full = false): Promise<string | null> {
  return inTurn(() => {
    const doc = new Y.Doc();
    try {
      Y.applyUpdate(doc, state);
      return boardPicture(
        yjsToElements(doc.getArray<YElement>("elements")) as unknown as DrawnElement[],
        Object.fromEntries(doc.getMap<{ dataURL?: string }>("assets").entries()),
        full,
      );
    } catch {
      return null; // Odd data in a board: it is shown without a picture.
    } finally {
      doc.destroy();
    }
  });
}

/** A picture may hold what people drew: it runs nothing and loads nothing. */
export const svgHeaders = (cache: string) => ({
  "Content-Type": "image/svg+xml; charset=utf-8",
  "Cache-Control": cache,
  "Content-Security-Policy": "default-src 'none'; img-src data:; sandbox",
  "X-Content-Type-Options": "nosniff",
});
