import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed unsubscribe links (NOT-02). The signature covers the person and the type, so a link
 * turns off only that one kind of email for that one person and cannot be forged.
 */
export function unsubscribeSignature(secret: string, userId: string, type: string): string {
  return createHmac("sha256", `unsubscribe:${secret}`)
    .update(`${userId}:${type}`)
    .digest("base64url")
    .slice(0, 32);
}

export function checkUnsubscribe(
  secret: string,
  userId: string,
  type: string,
  signature: string,
): boolean {
  const want = Buffer.from(unsubscribeSignature(secret, userId, type));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}
