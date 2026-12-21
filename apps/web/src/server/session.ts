import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { policiesToAccept } from "./consent";
import { auth, type Session } from "./auth";

export async function getSession(): Promise<Session | null> {
  return auth().api.getSession({ headers: await headers() });
}

/** Where a signed-in person should be, given their account state. */
export function destinationFor(
  user: Session["user"],
): "/welcome" | "/waiting" | "/suspended" | null {
  if (user.status === "suspended") return "/suspended";
  if (!user.onboardedAt) return "/welcome";
  if (user.status === "pending_guardian") return "/waiting";
  return null;
}

/**
 * Guard for app pages: signed in, onboarded and active. Server-side, so hidden UI is never the
 * only protection (SEC-10).
 */
export async function requireActiveUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const elsewhere = destinationFor(session.user);
  if (elsewhere) redirect(elsewhere);
  // A policy changed materially since they accepted it: ask again first (PRIV-02).
  if ((await pendingPolicies(session.user.id)).length > 0) redirect("/policy-update");
  return session;
}

/** Policies to accept again, looked up once per request. */
export const pendingPolicies = cache((userId: string) => policiesToAccept(userId));

/** True when the session started recently enough for sensitive actions (freshAge, 15 minutes). */
export function isFresh(session: Session, now = Date.now()): boolean {
  return now - new Date(session.session.createdAt).getTime() < 15 * 60 * 1000;
}
