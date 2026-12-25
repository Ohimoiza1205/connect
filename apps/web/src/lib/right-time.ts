/**
 * The time by our server's clock. A computer that is hours or minutes wrong is common, and with its
 * own time Home would call the lesson that is about to begin over (D-098).
 */
let off = 0;
const waiting = new Set<() => void>();

/** Shorter than this it is the way to the server and back, not the clock. */
const NOTICE_MS = 5000;

export const rightNow = () => Date.now() + off;

/** From any answer of our own server: its own words, or the time it was sent at. */
export function learnTime(from: Response | string | null | undefined) {
  const said = typeof from === "string" ? from : from?.headers.get("date");
  const at = said ? Date.parse(said) : NaN;
  if (Number.isNaN(at)) return;
  const now = at - Date.now();
  const next = Math.abs(now) < NOTICE_MS ? 0 : now;
  if (Math.abs(next - off) < NOTICE_MS) return;
  off = next;
  waiting.forEach((tell) => tell());
}

export function onRightTime(tell: () => void): () => void {
  waiting.add(tell);
  return () => {
    waiting.delete(tell);
  };
}
