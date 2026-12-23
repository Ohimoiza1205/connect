import type { Metadata } from "next";
import { SaveSwitch } from "@/components/app/save-switch";
import { saveEmailPrefAction } from "@/server/actions/notifications";
import { db } from "@/server/db";
import { NOTIFICATION_TYPES, emailOn, type NotificationType } from "@/server/notify/types";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Emails" };

const GROUPS = { people: "People", meetings: "Meetings", classes: "Classes" } as const;

/**
 * Which notifications also come by email (NOT-02). In-app notifications are always on. Only what
 * can happen to this person is listed: no classes, no class emails.
 */
export default async function EmailSettingsPage() {
  const { user } = await requireActiveUser();
  const prisma = db();
  const [saved, member] = await Promise.all([
    prisma.notificationSetting.findMany({ where: { userId: user.id } }),
    prisma.classMember.findMany({
      where: { userId: user.id },
      distinct: ["role"],
      select: { role: true },
    }),
  ]);
  const student = member.some((m) => m.role === "student");
  const teacher = member.some((m) => m.role !== "student");
  const types = (Object.keys(NOTIFICATION_TYPES) as NotificationType[]).filter((type) => {
    const t: { group: string; only?: string } = NOTIFICATION_TYPES[type];
    if (t.group !== "classes") return true;
    return t.only === "teacher" ? teacher : t.only === "student" ? student : student || teacher;
  });
  return (
    <section aria-labelledby="np-h">
      <h2 id="np-h" className="text-xl font-semibold">
        Emails
      </h2>
      <p className="mt-1 text-text-2">
        Sent to <span className="font-medium wrap-anywhere text-text">{user.email}</span>.
        Everything is in Connect too, under Notifications.
      </p>
      {Object.entries(GROUPS).map(([group, title]) => {
        const list = types.filter((t) => NOTIFICATION_TYPES[t].group === group);
        return list.length === 0 ? null : (
          <div key={group} role="group" aria-labelledby={`np-${group}`} className="mt-7">
            <h3 id={`np-${group}`} className="mb-1 font-semibold">
              {title}
            </h3>
            {list.map((type) => (
              <SaveSwitch
                key={type}
                label={NOTIFICATION_TYPES[type].label}
                on={emailOn(type, saved)}
                save={saveEmailPrefAction.bind(null, type)}
              />
            ))}
          </div>
        );
      })}
      <p className="mt-7 text-sm text-text-2">Sign-in codes and security emails are always sent.</p>
    </section>
  );
}
