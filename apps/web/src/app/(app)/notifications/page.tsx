import { SteadyForm } from "@/components/ui/steady-form";
import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { clock, dayWord } from "@/lib/relative-time";
import { cn } from "@/lib/cn";
import { markAllReadAction } from "@/server/actions/notifications";
import { listNotifications } from "@/server/notify/service";
import { newsBody } from "@/server/notify/when";
import type { NotificationType } from "@/server/notify/types";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Notifications" };

const ICON: Record<NotificationType, AppIconName> = {
  message: "messages",
  missed_call: "phone",
  meeting_invite: "meetings",
  meeting_waiting: "person",
  meeting_reminder: "calendar",
  class_live: "meetings",
  class_post: "classes",
  class_request: "person",
  class_place: "classes",
  assignment_new: "work",
  deadline_reminder: "calendar",
  work_returned: "check",
  work_turned_in: "work",
  private_comment: "messages",
};

/** In-app notifications (NOT-01), newest first, by day. Opening one marks it read. */
export default async function NotificationsPage() {
  const { user } = await requireActiveUser();
  const items = await listNotifications(user.id);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const unread = items.some((n) => !n.readAt);
  const days = new Map<string, typeof items>();
  for (const n of items) {
    const w = dayWord(n.createdAt, now, timeZone);
    const day = w[0]!.toUpperCase() + w.slice(1);
    days.set(day, [...(days.get(day) ?? []), n]);
  }
  return (
    <div className="max-w-2xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Notifications</h1>
        <div className="flex items-center gap-5">
          {unread ? (
            <SteadyForm action={markAllReadAction}>
              <Button type="submit" variant="secondary">
                Mark all as read
              </Button>
            </SteadyForm>
          ) : null}
          <Link
            href="/settings/notifications"
            className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
          >
            Email settings
          </Link>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="text-text-2">Nothing yet.</p>
      ) : (
        [...days.entries()].map(([day, list]) => (
          <section key={day} aria-label={day}>
            <h2 className="font-semibold">{day}</h2>
            <ul className="mt-1 divide-y divide-border-subtle">
              {list.map((n) => (
                <li key={n.id}>
                  <a
                    href={`/notifications/${n.id}`}
                    className="-mx-3 flex min-h-16 items-center gap-4 rounded-md px-3 py-2.5 hover:bg-surface tight:flex-wrap"
                  >
                    <AppIcon
                      name={ICON[n.type as NotificationType] ?? "bell"}
                      size={22}
                      className={n.readAt ? "text-muted" : "text-accent"}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block", n.readAt ? "" : "font-semibold")}>
                        {n.readAt ? null : <span className="sr-only">Unread: </span>}
                        {n.title}
                      </span>
                      <span className="line-clamp-2 text-sm text-text-2 empty:hidden">
                        {newsBody(n, timeZone, now)}
                      </span>
                    </span>
                    <time
                      dateTime={n.createdAt.toISOString()}
                      className="shrink-0 text-sm text-text-2 tight:order-last tight:-mt-2 tight:basis-full tight:pl-9.5"
                    >
                      {clock(n.createdAt, timeZone)}
                    </time>
                    <span
                      aria-hidden="true"
                      className={cn("size-2.5 rounded-full", n.readAt ? "" : "bg-accent")}
                    />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {items.length > 20 ? (
        <p className="text-sm text-text-2">Notifications are kept for 90 days.</p>
      ) : null}
    </div>
  );
}
