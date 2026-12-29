import { NextResponse, type NextRequest } from "next/server";
import { adminIpAllowed } from "@/lib/admin-ip";
import { buildCsp } from "@/lib/csp";
import { throughFront } from "@/lib/front";
import { clientIp } from "@/server/ip";

/** Optional ADMIN_IP_ALLOWLIST (ADM-AC-05): when set, Connect Admin answers only those addresses. */
function adminAllowed(request: NextRequest): boolean {
  const list = process.env.ADMIN_IP_ALLOWLIST;
  if (!list) return true;
  return adminIpAllowed(clientIp(request.headers), list);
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
    process.env.APP_URL,
  );
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // The page asked for, so sign-in can bring people back to it (F2). Always set here, so a
  // value sent by the browser is never trusted.
  requestHeaders.set("x-connect-path", request.nextUrl.pathname + request.nextUrl.search);
  // Proxies on the way write their own name here, and a server action is refused unless it matches
  // the page it came from. Through our front door that page is at APP_URL.
  if (process.env.APP_URL && throughFront(request.headers)) {
    requestHeaders.set("x-forwarded-host", new URL(process.env.APP_URL).host);
  }
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

/**
 * Every page goes through here, with no exceptions based on request headers. Skipping "prefetch"
 * requests (as the framework's own example does) would let anyone add that header to open Admin
 * from outside the address list and to get pages with no Content Security Policy. Only static
 * files and API routes, which set their own policy, are left out.
 */
export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|media/|favicon\\.svg$|sw\\.js$|icons/|robots\\.txt$|sitemap\\.xml$|manifest\\.webmanifest$|opengraph-image\\.png$|\\.well-known/).*)",
  ],
};
