import "server-only";
import { accountsEnv } from "@/lib/env";
import { db } from "../db";
import { queueEmails } from "../email/outbox";
import { newSignupEmail } from "../mail";
import { canStaff } from "../policy/staff";

/**
 * Registration notifications (ADM 3.4): staff who turned them on get the new person's name and
 * email, with a link to them in Admin. Disclosed in the Privacy Policy. Never throws.
 */
export async function notifyNewSignup(user: { id: string; name: string; email: string }) {
  try {
    const staff = await db().staffMember.findMany({
      where: { notifySignups: "instant", removedAt: null },
      select: { email: true, role: true },
    });
    const link = `${accountsEnv().APP_URL}/admin/users/${encodeURIComponent(user.id)}`;
    await queueEmails(
      staff
        .filter((s) => canStaff(s.role, "view_user_detail").allowed)
        .map((s) => ({
          kind: "signup" as const,
          email: newSignupEmail(s.email, user.name, user.email, link),
        })),
    );
  } catch (error) {
    console.error("sign-up notification failed", error);
  }
}
