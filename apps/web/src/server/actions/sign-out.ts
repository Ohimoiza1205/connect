"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/server/audit";
import { auth } from "@/server/auth";
import { dropSignedOut } from "@/server/calls/live";
import { getSession } from "@/server/session";

export async function signOut() {
  const h = await headers();
  const session = await getSession();
  if (session) {
    await audit("signed_out", { actorId: session.user.id, headers: h });
    await auth().api.signOut({ headers: h });
    await dropSignedOut(session.user.id);
  }
  redirect("/");
}

/** Sign out, then straight back to sign-in, for actions that need a recent sign-in. */
export async function signInAgain(next: string) {
  const h = await headers();
  const session = await getSession();
  if (session) {
    await audit("signed_out", { actorId: session.user.id, headers: h });
    await auth().api.signOut({ headers: h });
    await dropSignedOut(session.user.id);
  }
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
  redirect(`/sign-in?next=${encodeURIComponent(safe)}`);
}
