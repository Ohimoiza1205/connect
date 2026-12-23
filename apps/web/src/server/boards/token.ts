import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Short-lived tickets for the whiteboard sync server (D-029). The web app checks who may open a
 * board, then signs a ticket the sync server can verify with the shared COLLAB_SECRET. The same
 * format is implemented in apps/collab/src/token.ts; both test the same fixed example.
 *
 * Format: base64url(JSON claims) + "." + base64url(HMAC-SHA256(secret, first part)).
 */
export interface BoardTicket {
  /** Board id. */
  b: string;
  /** Who: a user id, or "guest:<attendee id>" for a meeting guest. */
  s: string;
  /** Display name shown next to their pointer. */
  n: string;
  /** "edit" or "view". */
  r: "edit" | "view";
  /** Expiry, seconds since 1970. */
  e: number;
}

export const TICKET_TTL_SECONDS = 5 * 60;

export function signTicket(claims: BoardTicket, secret: string): string {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyTicket(
  token: string,
  secret: string,
  nowSeconds: number,
): BoardTicket | null {
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as BoardTicket;
    if (typeof c.b !== "string" || typeof c.s !== "string" || typeof c.n !== "string") return null;
    if (c.r !== "edit" && c.r !== "view") return null;
    if (typeof c.e !== "number" || c.e < nowSeconds) return null;
    return c;
  } catch {
    return null;
  }
}

/** Signs a request from the web app to the sync server ("close this board's connections"). */
export function signInternal(path: string, boardId: string, secret: string, nowSeconds: number) {
  const ts = String(nowSeconds);
  const mac = createHmac("sha256", secret).update(`${path}\n${boardId}\n${ts}`).digest("hex");
  return { ts, mac };
}

function bodyMac(path: string, body: string, ts: string, secret: string): Buffer {
  const digest = createHash("sha256").update(body).digest("hex");
  return createHmac("sha256", secret).update(`${path}\n${digest}\n${ts}`).digest();
}

/** Checks a request from the sync server, signed over the path, body and time (60 seconds). */
export function verifyInternalBody(
  path: string,
  body: string,
  ts: string,
  mac: string,
  secret: string,
  nowSeconds: number,
): boolean {
  const t = Number(ts);
  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > 60) return false;
  const given = Buffer.from(mac, "hex");
  const want = bodyMac(path, body, ts, secret);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** The sync server signs its requests this way (implemented again in apps/collab). */
export function signInternalBody(path: string, body: string, secret: string, nowSeconds: number) {
  const ts = String(nowSeconds);
  return { ts, mac: bodyMac(path, body, ts, secret).toString("hex") };
}
