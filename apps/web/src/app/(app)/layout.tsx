import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { IncomingCall } from "@/components/call/incoming-call";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { unreadCount } from "@/server/notify/service";
import { requireActiveUser } from "@/server/session";

/** Signed-in area. Every page here is guarded on the server (SEC-10). */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireActiveUser();
  const unread = await unreadCount(user.id);
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex min-h-14 w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2">
          <Link href="/home" aria-label="Connect home" className="rounded-md">
            <Logo />
          </Link>
          <nav aria-label="Account" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link href="/home" className="text-text-2 hover:text-text">
              Home
            </Link>
            <Link href="/meetings" className="text-text-2 hover:text-text">
              Meetings
            </Link>
            <Link href="/classes" className="text-text-2 hover:text-text">
              Classes
            </Link>
            <Link href="/boards" className="text-text-2 hover:text-text">
              Boards
            </Link>
            <Link href="/calendar" className="text-text-2 hover:text-text">
              Calendar
            </Link>
            <Link href="/messages" className="text-text-2 hover:text-text">
              Messages
            </Link>
            <Link
              href="/notifications"
              className="inline-flex items-center gap-1.5 text-text-2 hover:text-text"
            >
              Notifications
              {unread > 0 ? (
                <span
                  data-testid="unread-count"
                  className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-medium text-on-accent"
                >
                  {unread > 99 ? "99+" : unread}
                  <span className="sr-only"> unread</span>
                </span>
              ) : null}
            </Link>
            <Link href="/settings" className="text-text-2 hover:text-text">
              Settings
            </Link>
            <span className="hidden text-muted sm:inline" aria-label="Signed in as">
              {user.name}
            </span>
            <SignOutButton />
          </nav>
        </div>
      </header>
      <IncomingCall />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">
        {children}
      </main>
    </>
  );
}
