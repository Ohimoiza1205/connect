import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Tickets signed by the web app (apps/web/src/server/boards/token.ts, same format and the same
 * fixed test example). base64url(JSON claims) + "." + base64url(HMAC-SHA256(secret, claims)).
 */
export interface BoardTicket {
  b: string;
  s: string;
  n: string;
  r: "edit" | "view";
  e: number;
}

function same(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyTicket(
  token: string,
  secret: string,
  nowSeconds: number,
): BoardTicket | null {
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  if (!same(Buffer.from(mac, "base64url"), expected)) return null;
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

/** Requests from the web app are signed over path, board and time, and expire after 60 s. */
export function verifyInternal(
  path: string,
  boardId: string,
  ts: string,
  mac: string,
  secret: string,
  nowSeconds: number,
): boolean {
  const t = Number(ts);
  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > 60) return false;
  const expected = createHmac("sha256", secret).update(`${path}\n${boardId}\n${ts}`).digest();
  return same(Buffer.from(mac, "hex"), expected);
}

export const documentName = (boardId: string) => `board:${boardId}`;
export const boardIdOf = (name: string) => (name.startsWith("board:") ? name.slice(6) : null);

/** Signs a request to the web app over the path, body and time. Checked in its boards/token.ts. */
export function signInternalBody(path: string, body: string, secret: string, nowSeconds: number) {
  const ts = String(nowSeconds);
  const digest = createHash("sha256").update(body).digest("hex");
  const mac = createHmac("sha256", secret).update(`${path}\n${digest}\n${ts}`).digest("hex");
  return { ts, mac };
}
