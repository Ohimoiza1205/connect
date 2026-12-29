import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { destinationFor } from "@/server/session";
import { safeNext } from "@/lib/safe-next";
import { originInUse } from "@/lib/front";

/** After sign-in: send the person to onboarding, the waiting page, or where they were going. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  // Behind a proxy (Tailscale Funnel) request.url says localhost, so the way back is built from ours.
  const base = originInUse(request.headers);
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(new URL("/sign-in", base));
  const next = safeNext(url.searchParams.get("next"));
  const elsewhere = destinationFor(session.user);
  // New people finish the welcome step first, then still land on the page they came for.
  const target =
    elsewhere === "/welcome" ? `/welcome?next=${encodeURIComponent(next)}` : (elsewhere ?? next);
  return NextResponse.redirect(new URL(target, base));
}
