"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cutConnections } from "@/server/account-state";
import { audit } from "@/server/audit";
import { auth, cleanName } from "@/server/auth";
import { dropSignedOut } from "@/server/calls/live";
import { tellClassesOf } from "../classes/leaving";
import { errorText, log } from "../ops/log";
import { db } from "@/server/db";
import { safeNext } from "@/lib/safe-next";
import { destinationFor, getSession, isFresh, requireActiveUser } from "@/server/session";
import { policiesToAccept, recordAcceptance } from "@/server/consent";

export type ActionState = { ok?: boolean; error?: string; message?: string };

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "That name is too long.")
    .transform(cleanName)
    .pipe(z.string().min(1, "Please enter your name.")),
  timeZone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Please choose a time zone from the list."),
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireActiveUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  await db().user.update({ where: { id: user.id }, data: parsed.data });
  await audit("profile_updated", { actorId: user.id, headers: await headers() });
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

export async function revokeSession(formData: FormData) {
  const { user, session } = await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  const h = await headers();
  // Look the session up by id within this user's own sessions only (no cross-account revocation).
  const target = await db().session.findFirst({ where: { id, userId: user.id } });
  if (target && target.id !== session.id) {
    await auth().api.revokeSession({ headers: h, body: { token: target.token } });
    await dropSignedOut(user.id);
    await audit("session_revoked", { actorId: user.id, headers: h });
  }
  revalidatePath("/settings/security");
}

export async function revokeOtherSessions() {
  const { user } = await requireActiveUser();
  const h = await headers();
  await auth().api.revokeOtherSessions({ headers: h });
  await dropSignedOut(user.id);
  await audit("session_revoked", { actorId: user.id, headers: h, meta: { scope: "others" } });
  revalidatePath("/settings/security");
}

export async function requestDeletion(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Not requireActiveUser: someone who will not accept a changed policy can still leave.
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const elsewhere = destinationFor(session.user);
  if (elsewhere) redirect(elsewhere);
  if (formData.get("confirm") !== "delete") {
    return { error: 'Type "delete" to confirm.' };
  }
  if (!isFresh(session)) {
    return {
      error: "For your safety, please sign out and sign in again, then try within 15 minutes.",
    };
  }
  const h = await headers();
  const prisma = db();
  await prisma.user.updateMany({
    where: { id: session.user.id, deletionRequestedAt: null },
    data: { deletionRequestedAt: new Date() },
  });
  await audit("deletion_requested", { actorId: session.user.id, headers: h });
  // Sign out everywhere: every session of this account is removed.
  await prisma.session.deleteMany({ where: { userId: session.user.id } });
  await cutConnections(session.user.id);
  // Last, when this sign-in can no longer be used to ask and cancel in turns. Their classes hear it,
  // but a fault there must not keep anyone from leaving.
  await tellClassesOf(session.user.id).catch((e: unknown) =>
    log("error", "class_end_not_told", { error: errorText(e) }),
  );
  redirect("/goodbye");
}

export async function cancelDeletion() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  // A deletion that staff started is not the person's to cancel; they can write to us about it.
  const kept = await db().user.updateMany({
    where: {
      id: session.user.id,
      deletionRequestedAt: { not: null },
      deletionByStaff: false,
      status: { not: "suspended" },
    },
    data: { deletionRequestedAt: null },
  });
  if (kept.count === 1) {
    await tellClassesOf(session.user.id);
    await audit("deletion_cancelled", { actorId: session.user.id, headers: await headers() });
  }
  revalidatePath("/", "layout");
}

/** Accept the policies that changed (PRIV-02), then carry on where the person was going. */
export async function acceptUpdatedPolicies(next: string) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const elsewhere = destinationFor(session.user);
  if (elsewhere) redirect(elsewhere);
  const pending = await policiesToAccept(session.user.id);
  if (pending.length > 0) {
    await recordAcceptance(session.user.id, pending);
    await audit("policies_accepted", {
      actorId: session.user.id,
      headers: await headers(),
      meta: { policies: pending },
    });
  }
  redirect(safeNext(next, "/home"));
}
