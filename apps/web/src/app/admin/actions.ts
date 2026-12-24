"use server";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { splitAddresses } from "@/lib/addresses";
import { suggestEmail } from "@/lib/mail-help";
import { inviteOnly } from "@/server/admission";
import { accountsEnv } from "@/lib/env";
import { deviceName } from "@/lib/device";
import { adminNext } from "@/lib/safe-next";
import { classesHear, cutConnections, reactivateUser, suspendUser } from "@/server/account-state";
import { askAnotherParent } from "@/server/guardian";
import { lockUser } from "@/server/lock-user";
import { STAFF_INVITE_HOURS, STAFF_INVITES_ENABLED, TOTP_PURPOSE } from "@/server/admin/constants";
import {
  confirmWithTotp,
  finishStaffSignIn,
  requestStaffCode as sendCodeToStaff,
  requireStaff,
  signOutStaff,
  startStaffSession,
  type Staff,
} from "@/server/admin/staff-auth";
import { audit, auditFirst, type AuditAction } from "@/server/audit";
import { isBrake, setBrake } from "@/server/brakes";
import { normaliseEmail, randomToken, sha256 } from "@/server/crypto";
import { db } from "@/server/db";
import { tellAccount } from "@/server/email/account-notice";
import { queueEmails } from "@/server/email/outbox";
import { staffInviteEmail } from "@/server/mail";
import { MAX_ADDRESSES, invitePeople, setInviteOnly, uninvite } from "@/server/admin/joining";
import { answerFeedback, closeFeedback, reopenFeedback } from "@/server/admin/feedback";
import { decideReports, reopenReports } from "@/server/admin/reports";
import { endMeetingById, liveMeetings, STAFF_CLOSE_HOURS } from "@/server/ops/operations";
import { clearsItself } from "@/server/ops/rules";
import { allowPhoto, takePhotoAway } from "@/server/photos/service";
import { canStaff, isStaffRole, STAFF_ROLE_NAMES, type StaffAction } from "@/server/policy/staff";
import { unseal } from "@/server/seal";
import { verifyTotp } from "@/server/totp";

export type AdminState = {
  ok?: boolean;
  error?: string;
  message?: string;
  step?: string;
  /** An alert that was just marked as handled, and can be opened again. */
  undoAlert?: string;
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

// ---------------------------------------------------------------------------------------------
// Staff sign-in (two steps: emailed code, then email code plus authenticator code)
// ---------------------------------------------------------------------------------------------

export async function requestStaffCode(_prev: AdminState, form: FormData): Promise<AdminState> {
  const email = text(form, "email");
  if (!z.email().safeParse(email).success) return { error: "Please enter a valid email address." };
  await sendCodeToStaff(email);
  // The same answer for everyone, so the form cannot be used to find staff addresses.
  return { step: "codes", message: email };
}

export async function completeStaffSignIn(_prev: AdminState, form: FormData): Promise<AdminState> {
  const result = await finishStaffSignIn(
    text(form, "email"),
    text(form, "code"),
    text(form, "totp"),
  );
  if (!result.ok) return { step: "codes", message: text(form, "email"), error: result.error };
  redirect(adminNext(text(form, "next")));
}

export async function staffSignOut() {
  await signOutStaff();
  redirect("/admin/sign-in");
}

// ---------------------------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------------------------

export async function acceptInvite(_prev: AdminState, form: FormData): Promise<AdminState> {
  const token = text(form, "token");
  const name = text(form, "name");
  const code = text(form, "totp");
  if (!name || name.length > 80) return { error: "Please enter your name." };
  const invite = await db().staffInvite.findUnique({ where: { tokenHash: sha256(token) } });
  if (
    !invite ||
    invite.acceptedAt ||
    invite.revokedAt ||
    invite.expiresAt < new Date() ||
    !invite.totpSealed
  ) {
    return {
      error:
        "This invitation is no longer valid. Make a new one on the server: docs/RUNBOOKS.md, section 11.",
    };
  }
  const secretKey = accountsEnv().BETTER_AUTH_SECRET;
  const secret = unseal(invite.totpSealed, secretKey, TOTP_PURPOSE);
  const step = verifyTotp(secret, code);
  if (step === null) {
    return { error: "That code did not match. Check the time on your phone and try again." };
  }
  const data = {
    name,
    role: invite.role,
    totpSealed: invite.totpSealed,
    totpLastStep: step,
    invitedById: invite.invitedById,
    removedAt: null,
  };
  const staff = await db().$transaction(async (tx) => {
    const claimed = await tx.staffInvite.updateMany({
      where: { id: invite.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    const member = await tx.staffMember.upsert({
      where: { email: invite.email },
      create: { email: invite.email, ...data },
      update: data,
    });
    // A new authenticator (a lost phone, say) ends every session opened with the old one.
    await tx.staffSession.deleteMany({ where: { staffId: member.id } });
    return member;
  });
  if (!staff) return { error: "This invitation was already used." };
  await startStaffSession(staff.id);
  await audit("staff_joined", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { role: staff.role },
  });
  redirect("/admin");
}

/** Sensitive changes need a fresh authenticator code, not only an open session (ADM-AC-04). */
async function reauth(staff: Staff, form: FormData): Promise<string | null> {
  return confirmWithTotp(staff, text(form, "totp"));
}

export async function inviteStaff(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("manage_staff");
  if (!STAFF_INVITES_ENABLED) {
    return { error: "Connect Admin is limited to the owner, so new staff cannot be invited." };
  }
  const email = normaliseEmail(text(form, "email"));
  const role = text(form, "role");
  if (!z.email().safeParse(email).success) return { error: "Please enter a valid email address." };
  if (!isStaffRole(role)) return { error: "Please choose a role." };
  const existing = await db().staffMember.findUnique({ where: { email } });
  if (existing && !existing.removedAt) return { error: "That person is already on the team." };
  const denied = await reauth(staff, form);
  if (denied) return { error: denied };

  const token = randomToken();
  await db().staffInvite.create({
    data: {
      email,
      role,
      tokenHash: sha256(token),
      invitedById: staff.id,
      expiresAt: new Date(Date.now() + STAFF_INVITE_HOURS * 60 * 60 * 1000),
    },
  });
  const link = `${accountsEnv().APP_URL}/admin/invite/${token}`;
  await queueEmails([
    { kind: "staff_invite", email: staffInviteEmail(email, STAFF_ROLE_NAMES[role], link) },
  ]);
  await audit("staff_invited", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { email, role },
  });
  revalidatePath("/admin/staff");
  return { ok: true, message: `Invitation sent to ${email}. It works for 72 hours.` };
}

export async function revokeInvite(form: FormData) {
  const staff = await requireStaff("manage_staff");
  const id = text(form, "id");
  await db().staffInvite.updateMany({
    where: { id, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await audit("staff_invite_revoked", { actorKind: "staff", actorId: staff.id, targetId: id });
  revalidatePath("/admin/staff");
}

async function ownersLeft(exceptId: string) {
  return db().staffMember.count({
    where: { role: "owner", removedAt: null, id: { not: exceptId } },
  });
}

export async function changeStaffRole(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("manage_staff");
  const id = text(form, "id");
  const role = text(form, "role");
  if (!isStaffRole(role)) return { error: "Please choose a role." };
  const target = await db().staffMember.findUnique({ where: { id } });
  if (!target || target.removedAt) return { error: "That person is not on the team." };
  if (target.role === role) return { error: `${target.name} already has that role.` };
  if (target.role === "owner" && role !== "owner" && (await ownersLeft(id)) === 0) {
    return { error: "Connect needs at least one owner." };
  }
  const denied = await reauth(staff, form);
  if (denied) return { error: denied };
  await db().$transaction([
    db().staffMember.update({ where: { id }, data: { role } }),
    // A new role takes effect at the next sign-in, so nothing runs with old permissions.
    db().staffSession.deleteMany({ where: { staffId: id } }),
  ]);
  await audit("staff_role_changed", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: id,
    headers: await headers(),
    meta: { from: target.role, to: role },
  });
  revalidatePath("/admin/staff");
  return { ok: true, message: `${target.name} is now ${STAFF_ROLE_NAMES[role]}.` };
}

export async function removeStaff(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("manage_staff");
  const id = text(form, "id");
  const target = await db().staffMember.findUnique({ where: { id } });
  if (!target || target.removedAt) return { error: "That person is not on the team." };
  if (target.role === "owner" && (await ownersLeft(id)) === 0) {
    return { error: "Connect needs at least one owner." };
  }
  const denied = await reauth(staff, form);
  if (denied) return { error: denied };
  // Removal ends every session at once (ADM-AC-08).
  await db().$transaction([
    db().staffMember.update({ where: { id }, data: { removedAt: new Date() } }),
    db().staffSession.deleteMany({ where: { staffId: id } }),
  ]);
  await audit("staff_removed", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: id,
    headers: await headers(),
  });
  if (id === staff.id) redirect("/admin/sign-in");
  revalidatePath("/admin/staff");
  return { ok: true, message: `${target.name} was removed and signed out.` };
}

export async function setSignupNotifications(
  _prev: AdminState,
  form: FormData,
): Promise<AdminState> {
  const staff = await requireStaff();
  const asked = text(form, "notify");
  const value = asked === "instant" || asked === "daily" ? asked : "off";
  if (value !== "off" && !canStaff(staff.role, "view_user_detail").allowed) {
    return { error: "Your role cannot see people's details, so it cannot get these emails." };
  }
  await db().staffMember.update({ where: { id: staff.id }, data: { notifySignups: value } });
  await audit("staff_notifications_changed", {
    actorKind: "staff",
    actorId: staff.id,
    meta: { notifySignups: value },
  });
  revalidatePath("/admin/settings");
  return {
    ok: true,
    message: {
      instant: "Saved. You get an email for every new account.",
      daily: "Saved. You get one summary email each day.",
      off: "Saved. No emails about new accounts.",
    }[value],
  };
}

// ---------------------------------------------------------------------------------------------
// Account actions (ADM 3.11). Every one needs a reason and is audit-logged.
// ---------------------------------------------------------------------------------------------

const reasonSchema = z
  .string()
  .trim()
  .min(5, "Please give a reason (at least a few words).")
  .max(500, "Please keep the reason under 500 characters.");

type AccountAction =
  | "suspend"
  | "reactivate"
  | "sign_out"
  | "mark_for_deletion"
  | "cancel_deletion"
  | "close_parent"
  | "open_parent"
  | "replace_parent"
  | "remove_photo"
  | "allow_photo";

const ACCOUNT_ACTIONS: Record<
  AccountAction,
  { permission: StaffAction; audit: AuditAction; reauth: boolean; done: string }
> = {
  suspend: {
    permission: "suspend_account",
    audit: "admin_suspended_user",
    reauth: false,
    done: "Account paused and signed out everywhere. They get an email about it.",
  },
  reactivate: {
    permission: "suspend_account",
    audit: "admin_reactivated_user",
    reauth: false,
    done: "Account active again. They get an email about it.",
  },
  sign_out: {
    permission: "force_sign_out",
    audit: "admin_signed_out_user",
    reauth: false,
    done: "Signed out of every device.",
  },
  mark_for_deletion: {
    permission: "mark_for_deletion",
    audit: "admin_marked_for_deletion",
    reauth: true,
    done: "Will be deleted in 30 days. They were signed out and get an email about it.",
  },
  cancel_deletion: {
    permission: "mark_for_deletion",
    audit: "admin_cancelled_deletion",
    reauth: false,
    done: "The deletion was stopped. They get an email about it.",
  },
  close_parent: {
    permission: "suspend_account",
    audit: "admin_closed_parent_page",
    reauth: false,
    done: "The parent page is closed for this account. Nobody gets an email about it.",
  },
  open_parent: {
    permission: "suspend_account",
    audit: "admin_opened_parent_page",
    reauth: false,
    done: "The parent page is open again for this account.",
  },
  replace_parent: {
    permission: "suspend_account",
    audit: "admin_replaced_parent",
    reauth: false,
    done: "The account waits for another parent or guardian, who has 30 days. The child gets an email.",
  },
  remove_photo: {
    permission: "suspend_account",
    audit: "admin_removed_photo",
    reauth: false,
    done: "The photo is gone, and they cannot add another one. They get an email about it.",
  },
  allow_photo: {
    permission: "suspend_account",
    audit: "admin_allowed_photo",
    reauth: false,
    done: "They can add a photo again.",
  },
};

export async function accountAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const kind = text(form, "what") as AccountAction;
  const spec = ACCOUNT_ACTIONS[kind];
  if (!spec) forbidden();
  const staff = await requireStaff(spec.permission);
  const userId = text(form, "userId");
  const reason = reasonSchema.safeParse(form.get("reason"));
  if (!reason.success) return { error: reason.error.issues[0]?.message };
  const user = await db().user.findUnique({
    where: { id: userId },
    select: { status: true, deletionRequestedAt: true, deletionByStaff: true },
  });
  if (!user) return { error: "That account no longer exists." };
  const paused = user.status === "suspended";
  if (kind === "suspend" && paused) return { error: "This account is already paused." };
  if (kind === "reactivate" && !paused) return { error: "This account is not paused." };
  // Someone who asked for it can stop it alone, unless they are paused and cannot get there.
  if (
    kind === "cancel_deletion" &&
    !(user.deletionRequestedAt && (user.deletionByStaff || paused))
  ) {
    return { error: "There is no deletion to stop here." };
  }
  if (spec.reauth) {
    const denied = await reauth(staff, form);
    if (denied) return { error: denied };
  }

  await auditFirst(spec.audit, {
    actorKind: "staff",
    actorId: staff.id,
    targetId: userId,
    reason: reason.data,
    headers: await headers(),
  });
  const prisma = db();
  let done = spec.done;
  switch (kind) {
    case "suspend":
      if (!(await suspendUser(userId))) return { error: "This account is already paused." };
      await tellAccount(userId, "paused");
      break;
    case "reactivate": {
      const status = await reactivateUser(userId);
      if (!status) return { error: "This account is not paused." };
      if (status === "pending_guardian") {
        done = "No longer paused. This child is still waiting for a parent to approve the account.";
      }
      await tellAccount(userId, "resumed");
      break;
    }
    case "close_parent":
    case "open_parent": {
      const closing = kind === "close_parent";
      // Behind the same lock as the parent's own changes, so that only one of them counts.
      const changed = await prisma.$transaction(async (tx) => {
        await lockUser(tx, userId);
        return tx.guardianRequest.updateMany({
          where: {
            userId,
            decision: "approved",
            closedAt: closing ? null : { not: null },
            // Once permission is taken back, closing the page would only stop them undoing it.
            ...(closing ? { user: { guardianWithdrawnAt: null } } : {}),
          },
          data: { closedAt: closing ? new Date() : null },
        });
      });
      if (changed.count === 0) return { error: "There is nothing to change here any more." };
      break;
    }
    case "replace_parent":
      if (!(await askAnotherParent(userId))) {
        return { error: "There is nothing to change here any more." };
      }
      break;
    case "remove_photo":
      if (!(await takePhotoAway(userId))) return { error: "There is no photo any more." };
      await tellAccount(userId, "photo");
      break;
    case "allow_photo":
      await allowPhoto(userId);
      break;
    case "sign_out":
      await prisma.session.deleteMany({ where: { userId } });
      await cutConnections(userId);
      break;
    case "cancel_deletion": {
      const kept = await prisma.user.updateMany({
        where: {
          id: userId,
          deletionRequestedAt: { not: null },
          OR: [{ deletionByStaff: true }, { status: "suspended" }],
        },
        data: { deletionRequestedAt: null, deletionByStaff: false },
      });
      if (kept.count !== 1) return { error: "There is no deletion to stop here." };
      await classesHear(userId);
      await tellAccount(userId, "kept");
      break;
    }
    case "mark_for_deletion":
      await prisma.$transaction([
        // Asking twice must not start the 30 days again.
        prisma.user.updateMany({
          where: { id: userId, deletionRequestedAt: null },
          data: { deletionRequestedAt: new Date() },
        }),
        prisma.user.update({ where: { id: userId }, data: { deletionByStaff: true } }),
        prisma.session.deleteMany({ where: { userId } }),
      ]);
      await cutConnections(userId);
      await classesHear(userId);
      await tellAccount(userId, "deletion");
      break;
  }
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: done };
}

// ---------------------------------------------------------------------------------------------
// Reports about people (COM-05)
// ---------------------------------------------------------------------------------------------

/** Decide everything open about one person at once, from the reports page. */
export async function decideReportsAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("handle_reports");
  const asked = text(form, "decision");
  const decision = asked === "pause" || asked === "let_in" ? asked : "no_action";
  if (decision !== "no_action" && !canStaff(staff.role, "suspend_account").allowed) forbidden();
  const reason = reasonSchema.safeParse(form.get("reason"));
  if (!reason.success) return { error: reason.error.issues[0]?.message };
  // Only the reports that were on the screen: one that arrived since has not been read yet.
  const ids = form.getAll("report").map(String).slice(0, 200);
  const result = await decideReports(
    { ids, decision, note: reason.data, staffId: staff.id },
    await headers(),
  );
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Take back a decision about reports, with what it did to the account when asked to. */
export async function reopenReportsAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("handle_reports");
  const undo = text(form, "undo") === "1";
  if (undo && !canStaff(staff.role, "suspend_account").allowed) forbidden();
  const ids = form.getAll("report").map(String).slice(0, 200);
  const result = await reopenReports(ids, staff.id, await headers(), { undo });
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin", "layout");
  const open = result.reopened === 1 ? "The report is open again." : "The reports are open again.";
  return { ok: true, message: `${result.account} ${open}`.trim() };
}

/** Answer feedback by email, or only put it aside (D-090). */
export async function feedbackAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("handle_feedback");
  const id = text(form, "feedback");
  const what = text(form, "do");
  const by = { staffId: staff.id, headers: await headers() };
  const answer = text(form, "answer").slice(0, 4000);
  if (what === "answer" && answer.length < 2) return { error: "Write your answer first." };
  const result =
    what === "answer"
      ? await answerFeedback(id, answer, by)
      : what === "reopen"
        ? await reopenFeedback(id, by)
        : await closeFeedback(id, by);
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin", "layout");
  return { ok: true, message: result.message };
}

// ---------------------------------------------------------------------------------------------
// Brakes (D-050)
// ---------------------------------------------------------------------------------------------

export async function setBrakeAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("pull_brakes");
  const key = text(form, "key");
  const on = text(form, "on") === "1";
  if (!isBrake(key)) forbidden();
  // Optional: in the middle of an attack, the button matters more than the words.
  const why = text(form, "reason").slice(0, 500) || "No reason given";
  await auditFirst(on ? "admin_brake_on" : "admin_brake_off", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: key,
    reason: why,
    headers: await headers(),
  });
  const changed = await setBrake(key, on, why, staff.id);
  revalidatePath("/admin", "layout");
  if (!changed) return { error: "Someone changed this just now. Look again." };
  if (!on)
    return {
      ok: true,
      message: key === "guests" ? "Guests can join again." : "New accounts are possible again.",
    };
  if (key === "signups") return { ok: true, message: "Nobody can make a new account now." };
  const live = await liveMeetings();
  return {
    ok: true,
    message: !live
      ? "New guests are kept out now. Guests already in a call stay."
      : live.length === 0
        ? "New guests are kept out now. Nobody is in a call."
        : `New guests are kept out now. ${live.length === 1 ? "1 call is" : `${live.length} calls are`} going on, and guests in it stay: see Live calls.`,
  };
}

/** Let only invited people make an account, or anyone (D-072). */
export async function setInviteOnlyAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("admit_people");
  const on = text(form, "on") === "1";
  await auditFirst(on ? "admin_joining_invited" : "admin_joining_open", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
  });
  const changed = await setInviteOnly(on, staff.id);
  revalidatePath("/admin", "layout");
  if (!changed) return { error: "Someone changed this just now. Look again." };
  return {
    ok: true,
    message: on
      ? "Only invited people can make an account now."
      : "Anyone can make an account now.",
  };
}

export async function invitePeopleAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("admit_people");
  const typed = splitAddresses(text(form, "emails"));
  if (typed.length === 0) return { error: "Enter at least one email address." };
  if (typed.length > MAX_ADDRESSES) {
    return { error: `That is ${typed.length} addresses. Up to ${MAX_ADDRESSES} fit in one go.` };
  }
  const wrong = typed.find((e) => !z.email().max(254).safeParse(e).success);
  if (wrong) return { error: `"${wrong.slice(0, 80)}" is not an email address. Nobody was added.` };
  const write = form.get("write") === "on";
  await auditFirst("admin_people_invited", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { count: typed.length, emailed: write },
  });
  const { added, members } = await invitePeople(typed, write, staff);
  revalidatePath("/admin/joining");
  const has = members ? ` ${members} already ${members === 1 ? "has" : "have"} an account.` : "";
  if (added === 0) return { ok: true, message: `Nobody was added.${has}` };
  const people = added === 1 ? "1 person" : `${added} people`;
  const typos = typed.filter((e) => suggestEmail(e)).slice(0, 5);
  const check = typos.length ? ` Check the spelling of ${typos.join(", ")}.` : "";
  // True, but not the whole truth while the door is open to everybody.
  const open = (await inviteOnly())
    ? ""
    : " So can anyone else, until you let in only invited people.";
  return {
    ok: true,
    message: `${people} can make an account${write ? ", and an email is on its way to them" : ""}.${has}${check}${open}`,
  };
}

export async function uninviteAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("admit_people");
  const id = text(form, "id").slice(0, 64);
  await auditFirst("admin_person_uninvited", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: id,
    headers: await headers(),
  });
  const gone = await uninvite(id);
  revalidatePath("/admin/joining");
  return gone
    ? {
        ok: true,
        message: "Taken off the list. A teacher or a host may still have invited this address.",
      }
    : { error: "This address is not on the list any more." };
}

/** End one of your other Admin sessions, or all of them: a lost laptop, a strange network. */
export async function signOutOtherStaffSessions(
  _prev: AdminState,
  form: FormData,
): Promise<AdminState> {
  const staff = await requireStaff();
  const only = text(form, "session");
  const where = {
    staffId: staff.id,
    id: only ? { equals: only, not: staff.sessionId } : { not: staff.sessionId },
  };
  const sessions = await db().staffSession.findMany({ where, select: { userAgent: true } });
  if (sessions.length === 0) return { error: "That device is already signed out." };
  await auditFirst("staff_signed_out_others", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { devices: sessions.length },
  });
  await db().staffSession.deleteMany({ where });
  revalidatePath("/admin/security");
  return {
    ok: true,
    message:
      sessions.length === 1
        ? `Signed out: ${deviceName(sessions[0]!.userAgent)}. Whoever has it cannot open Admin any more.`
        : `Signed out ${sessions.length} other devices. Only this one is still in Admin.`,
  };
}

// ---------------------------------------------------------------------------------------------
// Operations (Phase 17): emergency meeting end (ADM 3.6) and alerts
// ---------------------------------------------------------------------------------------------

export async function endMeetingAsStaff(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("end_meeting");
  const reason = reasonSchema.safeParse(form.get("reason"));
  if (!reason.success) return { error: reason.error.issues[0]?.message };
  const meetingId = text(form, "meetingId");
  if (!/^[0-9a-f-]{36}$/.test(meetingId)) return { error: "That meeting no longer exists." };
  await auditFirst("admin_ended_meeting", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: meetingId,
    reason: reason.data,
    headers: await headers(),
  });
  if (!(await endMeetingById(meetingId))) return { error: "That meeting no longer exists." };
  revalidatePath("/admin/live");
  return {
    ok: true,
    message: `The call was ended for everyone. Its link stays closed for ${STAFF_CLOSE_HOURS} hours.`,
  };
}

export async function resolveAlert(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("resolve_alerts");
  const id = text(form, "alertId");
  const alert = await db().opsAlert.findUnique({ where: { id }, select: { key: true } });
  if (alert && clearsItself(alert.key)) {
    return { error: "This one clears by itself when it works again." };
  }
  const done = await db().opsAlert.updateMany({
    where: { id, resolvedAt: null },
    data: { resolvedAt: new Date(), resolvedBy: staff.id },
  });
  if (done.count !== 1) return { error: "This alert was already resolved." };
  await audit("admin_resolved_alert", { actorKind: "staff", actorId: staff.id, targetId: id });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Marked as handled.", undoAlert: id };
}

/** Undo "Mark as handled". */
export async function reopenAlert(_prev: AdminState, form: FormData): Promise<AdminState> {
  const staff = await requireStaff("resolve_alerts");
  const id = text(form, "alertId");
  const alert = await db().opsAlert.findUnique({ where: { id }, select: { key: true } });
  // The same thing may have come up again since, as a new alert.
  if (alert && (await db().opsAlert.count({ where: { key: alert.key, resolvedAt: null } })) > 0) {
    return { error: "It is already back on the list." };
  }
  const done = await db().opsAlert.updateMany({
    where: { id, resolvedBy: { not: null }, NOT: { resolvedBy: "system" } },
    data: { resolvedAt: null, resolvedBy: null },
  });
  if (done.count !== 1) return { error: "It is already back on the list." };
  await audit("admin_reopened_alert", { actorKind: "staff", actorId: staff.id, targetId: id });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Back on the list." };
}
