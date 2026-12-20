import "server-only";
import { serverEnv } from "@/lib/env";

/** JSON reply that is never cached and cannot be framed or run (SEC-30). */
export function json(body: unknown, status = 200, extra?: HeadersInit): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      ...extra,
    },
  });
}

/**
 * Cross-site request check for JSON endpoints that change state: the browser's Origin header
 * must be this app's own origin. Forms from other sites cannot send JSON with our origin.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  return origin === new URL(serverEnv().APP_URL).origin;
}

export const guestCookieName = (meetingId: string) => `connect_mg_${meetingId.slice(0, 12)}`;
