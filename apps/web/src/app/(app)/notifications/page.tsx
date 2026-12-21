import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { markAllReadAction } from "@/server/actions/notifications";
import { whenText } from "@/server/assignments/format";
import { listNotifications } from "@/server/notify/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Notifications" };

/** In-app notifications (NOT-01), newest first. Opening one marks it read. */
export default async function NotificationsPage() {
  const { user } = await requireActiveUser();
  const items = await listNotifications(user.id);
  const timeZone = user.timeZone ?? "UTC";
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/settings/notifications" className="text-accent hover:underline">
            Email settings
          </Link>
          {unread > 0 ? (
            <form action={markAllReadAction}>
              <Button type="submit" variant="secondary" size="sm">
                Mark all as read
              </Button>
            </form>
          ) : null}
        </div>
      </div>
      {items.length === 0 ? (
        <p className="text-text-2">Nothing yet. Messages, class news and reminders show up here.</p>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
          {items.map((n) => (
            <li key={n.id} className={n.readAt ? "" : "bg-accent-subtle/40"}>
              <a href={`/notifications/${n.id}`} className="block px-4 py-3 hover:bg-surface">
                <span className={`block ${n.readAt ? "" : "font-semibold"}`}>
                  {n.readAt ? null : <span className="sr-only">Unread: </span>}
                  {n.title}
                </span>
                {n.body ? (
                  <span className="block truncate text-sm text-text-2">{n.body}</span>
                ) : null}
                <span className="block text-xs text-muted">
                  <time dateTime={n.createdAt.toISOString()}>
                    {whenText(n.createdAt, timeZone)}
                  </time>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">Notifications are kept for 90 days.</p>
    </div>
  );
}
