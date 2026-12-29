import { createHash, timingSafeEqual } from "node:crypto";

/**
 * A front door: a service that hands every request on to this server under a nicer address (D-102,
 * see deploy/front). It adds a secret to each request, so that what it says about the visitor can
 * be believed. Set FRONT_SECRET and OTHER_APP_URL together, or neither.
 */
export const FRONT_HEADER = "x-connect-front";

type Env = Record<string, string | undefined>;

const digest = (v: string) => createHash("sha256").update(v).digest();

/** Whether this request came through our own front door, and not from someone who says so. */
export function throughFront(headers: Headers, env: Env = process.env): boolean {
  const said = headers.get(FRONT_HEADER);
  if (!env.FRONT_SECRET || !said) return false;
  return timingSafeEqual(digest(said), digest(env.FRONT_SECRET));
}

/** The visitor's address as the front door saw it, or null when the request did not use it. */
export function frontIp(headers: Headers, env: Env = process.env): string | null {
  return throughFront(headers, env) ? headers.get("x-vercel-forwarded-for") : null;
}

/** Every address people may use this app at, the main one first. */
export function appOrigins(env: Env = process.env): string[] {
  return [env.APP_URL ?? "http://localhost:3000", env.OTHER_APP_URL]
    .filter((v): v is string => Boolean(v))
    .map((v) => new URL(v).origin);
}

/**
 * The address this visitor is using now. Someone who is signed in at one address is not signed in
 * at the other, so being sent on inside the app must never change it. Links that are sent to
 * people always use APP_URL.
 */
export function originInUse(headers: Headers, env: Env = process.env): string {
  const [main, other] = appOrigins(env) as [string, string?];
  return !other || throughFront(headers, env) ? main : other;
}
