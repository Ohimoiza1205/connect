import "server-only";
import { serverEnv } from "@/lib/env";
import { DELETION_GRACE_DAYS } from "../account";
import { db } from "../db";
import { accountNoticeEmail, type AccountNotice } from "../mail";
import { errorText, log } from "../ops/log";
import { queueEmails } from "./outbox";

/**
 * Tell someone what Connect staff did to their account. It never says why, that anyone reported
 * them, or who decided: those stay in the audit log. The change has already been made, so an email
 * that cannot be queued is logged and does not undo it.
 */
export async function tellAccount(userId: string, notice: AccountNotice): Promise<void> {
  try {
    const user = await db().user.findUnique({
      where: { id: userId },
      select: { email: true, status: true, deletionRequestedAt: true },
    });
    if (!user) return;
    const erased = user.deletionRequestedAt
      ? new Date(user.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * 86_400_000)
      : null;
    const email = accountNoticeEmail(user.email, notice, {
      contact: serverEnv().CONTACT_EMAIL,
      erased,
      waitsForParent: user.status === "pending_guardian",
    });
    // The newest state is the one that counts: paused by mistake and let in again sends one email.
    // A pause, a deletion and a photo are different stories, and none must replace the other.
    const about =
      notice === "photo"
        ? "account:photo"
        : notice === "deletion" || notice === "kept"
          ? "account:deletion"
          : "account:pause";
    await queueEmails([{ kind: "account_notice", email, about }]);
  } catch (error) {
    log("error", "account_notice_failed", { error: errorText(error) });
  }
}
