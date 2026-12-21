import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NOTIFICATION_TYPES, isNotificationType } from "@/server/notify/types";
import { applyUnsubscribe } from "@/server/notify/unsubscribe-action";

export const metadata: Metadata = { title: "Email settings", robots: { index: false } };

type Search = Promise<{ u?: string; t?: string; s?: string; done?: string }>;

/**
 * Unsubscribe from one kind of notification email (NOT-02). Opening the link changes nothing
 * (mail scanners open links); the button does.
 */
export default async function UnsubscribePage({ searchParams }: { searchParams: Search }) {
  const { u = "", t = "", s = "", done } = await searchParams;
  const label = isNotificationType(t) ? NOTIFICATION_TYPES[t].label : null;
  async function confirm() {
    "use server";
    const ok = await applyUnsubscribe(u, t, s);
    redirect(ok ? `/unsubscribe?t=${encodeURIComponent(t)}&done=1` : "/unsubscribe");
  }
  if (done && label) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Emails turned off</h1>
        <p className="text-text-2">
          You will no longer get emails for &quot;{label}&quot;. You still see them under
          Notifications in Connect.
        </p>
        <p className="text-sm">
          <Link href="/settings/notifications" className="text-accent underline">
            Change your email settings
          </Link>
        </p>
      </div>
    );
  }
  if (!label || !u || !s) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">This link does not work</h1>
        <p className="text-text-2">
          Sign in and choose your emails in{" "}
          <Link href="/settings/notifications" className="text-accent underline">
            Settings
          </Link>
          .
        </p>
      </div>
    );
  }
  return (
    <form action={confirm} className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Turn off these emails?</h1>
      <p className="text-text-2">
        Stop emails for &quot;{label}&quot;. You will still see them in Connect.
      </p>
      <Button type="submit">Turn off emails</Button>
    </form>
  );
}
