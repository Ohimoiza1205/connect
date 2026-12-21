import type { Metadata } from "next";
import { EmailPrefsForm } from "@/components/app/email-prefs-form";
import { saveEmailPrefsAction } from "@/server/actions/notifications";
import { db } from "@/server/db";
import { NOTIFICATION_TYPES, emailOn, type NotificationType } from "@/server/notify/types";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Notifications" };

/** Which notifications also come by email (NOT-02). In-app notifications are always on. */
export default async function NotificationSettingsPage() {
  const { user } = await requireActiveUser();
  const saved = await db().notificationSetting.findMany({ where: { userId: user.id } });
  const rows = (Object.keys(NOTIFICATION_TYPES) as NotificationType[]).map((type) => ({
    type,
    label: NOTIFICATION_TYPES[type].label,
    email: emailOn(type, saved),
  }));
  return (
    <section aria-labelledby="np-h" className="space-y-3">
      <h2 id="np-h" className="text-xl font-semibold">
        Notifications
      </h2>
      <p className="text-text-2">
        Everything shows under Notifications in Connect. Choose what you also get by email at{" "}
        <span className="font-medium">{user.email}</span>. Sign-in codes and security emails are
        always sent.
      </p>
      <EmailPrefsForm action={saveEmailPrefsAction} rows={rows} />
    </section>
  );
}
