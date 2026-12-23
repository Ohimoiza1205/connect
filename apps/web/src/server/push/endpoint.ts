import { createECDH } from "node:crypto";

/** The push services of the browsers people use. Our server posts to nothing else (SEC-20). */
const SERVICES: [name: string, host: string][] = [
  ["Google", "fcm.googleapis.com"],
  ["Mozilla", ".push.services.mozilla.com"],
  ["Apple", ".push.apple.com"],
  ["Microsoft", ".notify.windows.com"],
];

/**
 * Which push service an address belongs to, or null when we do not post there. The address comes
 * from the browser, so without this list anyone could point our server at another machine. local:
 * this app itself runs on localhost (development and tests).
 */
export function pushService(endpoint: string, local = false): string | null {
  if (endpoint.length > 1024 || !URL.canParse(endpoint)) return null;
  const u = new URL(endpoint);
  if (u.username || u.password) return null;
  if (local && u.protocol === "http:" && u.hostname === "127.0.0.1") return "Test";
  if (u.protocol !== "https:" || u.port !== "") return null;
  const found = SERVICES.find(([, host]) =>
    host.startsWith(".") ? u.hostname.endsWith(host) : u.hostname === host,
  );
  return found?.[0] ?? null;
}

/** The two keys a browser gives with its address: a point on the curve, and 16 bytes. */
export function goodKeys(k: { p256dh: string; auth: string }): boolean {
  const point = Buffer.from(k.p256dh, "base64url");
  if (point.length !== 65 || point[0] !== 4) return false;
  if (Buffer.from(k.auth, "base64url").length !== 16) return false;
  try {
    const mine = createECDH("prime256v1");
    mine.generateKeys();
    mine.computeSecret(point);
    return true;
  } catch {
    return false;
  }
}
