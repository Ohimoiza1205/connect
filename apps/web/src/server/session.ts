import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { safeNext } from "@/lib/safe-next";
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
 * For API routes: the session of someone who may use Connect right now, or null. Paused people,
 * children waiting for a parent and unfinished sign-ups can hold a session, so a plain
 * getSession() is never enough to act on something (SEC-10).
 */
export async function getActiveSession(): Promise<Session | null> {
  const session = await getSession();
  return session && !destinationFor(session.user) ? session : null;
}

/**
 * Guard for app pages: signed in, onboarded and active. Server-side, so hidden UI is never the
 * only protection (SEC-10).
 */
export async function requireActiveUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(await withNext("/sign-in"));
  const elsewhere = destinationFor(session.user);
  if (elsewhere) redirect(elsewhere);
  // A policy changed materially since they accepted it: ask again first (PRIV-02).
  if ((await pendingPolicies(session.user.id)).length > 0) {
    redirect(await withNext("/policy-update"));
  }
  return session;
}

/** A step in between, with the page they asked for as "next" so they come back to it (F2). */
async function withNext(step: "/sign-in" | "/policy-update"): Promise<string> {
  const asked = safeNext((await headers()).get("x-connect-path"), "/home");
  if (asked === "/home") return step;
  // A pupil with a class link has no account yet, most of the time. Both screens take either.
  const screen =
    step === "/sign-in" && /^\/classes\/(join|invite)\//.test(asked) ? "/sign-up" : step;
  return `${screen}?next=${encodeURIComponent(asked)}`;
}

/** Policies to accept again, looked up once per request. */
export const pendingPolicies = cache((userId: string) => policiesToAccept(userId));

/** True when the session started recently enough for sensitive actions (freshAge, 15 minutes). */
export function isFresh(session: Session, now = Date.now()): boolean {
  return now - new Date(session.session.createdAt).getTime() < 15 * 60 * 1000;
}
