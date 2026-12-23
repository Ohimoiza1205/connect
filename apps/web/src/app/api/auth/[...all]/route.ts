import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest } from "next/server";
import { z } from "zod";
import { accountsEnv } from "@/lib/env";
import { auth, CLIENT_IP_HEADER } from "@/server/auth";
import { readBytes, MAX_JSON_BYTES } from "@/server/body";
import { json } from "@/server/calls/http";
import { normaliseEmail } from "@/server/crypto";
import {
  KNOWN_DEVICE_COOKIE,
  KNOWN_DEVICE_DAYS,
  newDeviceMark,
  readDeviceMark,
} from "@/server/known-device";
import { clientIp } from "@/server/ip";
import { mayTryCode, maySendCode } from "@/server/sign-in-limits";

/**
 * The only sign-in addresses the browser may call. Better Auth serves many more by default
 * (changing the profile, listing session tokens, password and email changes) which Connect either
 * does not use or does itself with its own checks, so anything not listed here does not exist.
 */
const ALLOWED = {
  GET: [/^\/callback\/[a-z]+$/, /^\/error$/, /^\/get-session$/],
  POST: [/^\/email-otp\/send-verification-otp$/, /^\/sign-in\/email-otp$/, /^\/sign-in\/social$/],
} as const;

const emailBody = z.object({ email: z.email().max(254), type: z.string().optional() });

async function handle(request: Request, method: "GET" | "POST"): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "");
  if (!ALLOWED[method].some((p) => p.test(path))) return json({ error: "not_found" }, 404);

  const ip = clientIp(request.headers);
  const headers = new Headers(request.headers);
  headers.delete(CLIENT_IP_HEADER);
  if (ip) headers.set(CLIENT_IP_HEADER, ip);
  if (method === "GET") {
    return toNextJsHandler(auth()).GET(new Request(request.url, { method, headers }));
  }

  const bytes = await readBytes(request, MAX_JSON_BYTES);
  if (!bytes) return json({ message: "Too large", code: "TOO_LARGE" }, 413);
  const forward = () =>
    toNextJsHandler(auth()).POST(
      new Request(request.url, { method, headers, body: new Uint8Array(bytes) }),
    );
  if (path !== "/sign-in/social") {
    let body: unknown = null;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      // Refused below.
    }
    const parsed = emailBody.safeParse(body);
    if (!parsed.success) return json({ message: "Invalid email", code: "INVALID_EMAIL" }, 400);
    const { type } = parsed.data;
    const email = normaliseEmail(parsed.data.email);
    const device = readDeviceMark(cookieOf(request, KNOWN_DEVICE_COOKIE), email);
    if (path === "/sign-in/email-otp") {
      if (!(await mayTryCode(email, ip, device))) {
        return json({ message: "Too many tries", code: "TOO_MANY_REQUESTS" }, 429);
      }
      const response = await forward();
      if (response.ok && !device) {
        response.headers.append("set-cookie", deviceCookie(newDeviceMark(email)));
      }
      return response;
    } else {
      if (type !== "sign-in") return json({ message: "Invalid type", code: "INVALID_TYPE" }, 400);
      // Over the limit: say yes and do nothing. The answer is the same for everyone (SEC-04), and
      // stopping before a new code is made keeps the last emailed one working.
      if (!(await maySendCode(email, ip, device))) return json({ success: true });
    }
  }
  return forward();
}

function cookieOf(request: Request, name: string): string | undefined {
  return new NextRequest(request.url, { headers: request.headers }).cookies.get(name)?.value;
}

function deviceCookie(value: string): string {
  const secure = accountsEnv().APP_URL.startsWith("https://") ? "; Secure" : "";
  const seconds = KNOWN_DEVICE_DAYS * 86_400;
  return `${KNOWN_DEVICE_COOKIE}=${value}; Path=/api/auth; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure}`;
}

export const GET = (request: Request) => handle(request, "GET");
export const POST = (request: Request) => handle(request, "POST");
