import { NextResponse, type NextRequest } from "next/server";
import { adminIpAllowed } from "@/lib/admin-ip";
import { buildCsp } from "@/lib/csp";

/** Optional ADMIN_IP_ALLOWLIST (ADM-AC-05): when set, Connect Admin answers only those addresses. */
function adminAllowed(request: NextRequest): boolean {
  const list = process.env.ADMIN_IP_ALLOWLIST;
  if (!list) return true;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  return adminIpAllowed(ip, list);
}

/**
 * Per-request Content Security Policy with a fresh nonce (D-019, D-021). Next.js reads the nonce
 * from the request header and adds it to its own scripts, so no inline script runs without it.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/admin") && !adminAllowed(request)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(
    nonce,
    process.env.NODE_ENV === "development",
    process.env.LIVEKIT_URL,
    process.env.COLLAB_URL,
  );
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // The page asked for, so sign-in can bring people back to it (F2). Always set here, so a
  // value sent by the browser is never trusted.
  requestHeaders.set("x-connect-path", request.nextUrl.pathname + request.nextUrl.search);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.svg|\\.well-known).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
