import "server-only";
import { withoutZero } from "./clean";

/**
 * Reads a request body up to `max` bytes and stops there (SEC-31). Never trust Content-Length: a
 * client can leave it out and keep sending until the server runs out of memory. Returns null when
 * the body is too large, or when the sender left before its end: nobody waits for that answer, and
 * someone who moves on to the next page is not a fault of the server.
 */
export async function readBytes(req: Request, max: number): Promise<Uint8Array | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const next = await reader.read().catch(() => null);
    if (!next) return null;
    const { done, value } = next;
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Small JSON bodies only: every JSON endpoint takes a few short fields. */
export const MAX_JSON_BYTES = 16 * 1024;

/** The parsed JSON body, or null when it is missing, malformed or too large. */
export async function readJson(req: Request, max = MAX_JSON_BYTES): Promise<unknown> {
  const bytes = await readBytes(req, max);
  if (!bytes) return null;
  try {
    // As the database will keep it (clean.ts), so what is compared later is the same text.
    return withoutZero(JSON.parse(new TextDecoder().decode(bytes)) as unknown);
  } catch {
    return null;
  }
}
