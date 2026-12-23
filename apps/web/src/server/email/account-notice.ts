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
      select: { email: true, deletionRequestedAt: true },
    });
    if (!user) return;
    const erased = user.deletionRequestedAt
      ? new Date(user.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * 86_400_000)
      : null;
    const email = accountNoticeEmail(user.email, notice, serverEnv().CONTACT_EMAIL, erased);
    // The newest state is the one that counts: paused by mistake and let in again sends one email.
    await queueEmails([{ kind: "account_notice", email, about: "account" }]);
  } catch (error) {
    log("error", "account_notice_failed", { error: errorText(error) });
  }
}
