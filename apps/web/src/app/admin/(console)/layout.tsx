import Link from "next/link";
import { Suspense } from "react";
import { staffSignOut } from "@/app/admin/actions";
import { AdminIcon, type AdminIconName } from "@/components/admin/icons";
import { ResultProvider } from "@/components/admin/result";
import { FindPerson, PhoneNav, SideNav } from "@/components/admin/shell";
import { Avatar } from "@/components/app/avatar";
import { Logo, LogoMark } from "@/components/brand/logo";
import { menuCounts } from "@/server/admin/today";
import { requireStaff } from "@/server/admin/staff-auth";
import {
  canStaff,
  STAFF_ROLE_NAMES,
  type StaffAction,
  type StaffRole,
} from "@/server/policy/staff";

type Entry = { href: string; label: string; icon: AdminIconName; needs?: StaffAction };
const NAV: { items: Entry[] }[] = [
  { items: [{ href: "/admin", label: "Today", icon: "today", needs: "view_overview" }] },
  {
    items: [
      { href: "/admin/users", label: "People", icon: "people", needs: "view_users" },
      { href: "/admin/joining", label: "Who can join", icon: "joining", needs: "admit_people" },
      { href: "/admin/reports", label: "Reports", icon: "reports", needs: "handle_reports" },
      { href: "/admin/feedback", label: "Feedback", icon: "feedback", needs: "handle_feedback" },
      { href: "/admin/signups", label: "Usage", icon: "usage", needs: "view_analytics" },
    ],
  },
  {
    items: [
      { href: "/admin/calls", label: "Calls", icon: "calls", needs: "view_analytics" },
      { href: "/admin/live", label: "Live calls", icon: "live", needs: "view_operations" },
      {
        href: "/admin/operations",
        label: "Operations",
        icon: "operations",
        needs: "view_operations",
      },
      { href: "/admin/brakes", label: "Pause features", icon: "pause", needs: "pull_brakes" },
    ],
  },
  {
    items: [
      { href: "/admin/security", label: "Security", icon: "security", needs: "view_security" },
      { href: "/admin/audit", label: "Audit log", icon: "audit", needs: "view_audit" },
      { href: "/admin/legal", label: "Legal", icon: "legal", needs: "view_legal" },
    ],
  },
  {
    items: [
      { href: "/admin/staff", label: "Staff", icon: "staff", needs: "manage_staff" },
      { href: "/admin/settings", label: "My settings", icon: "settings" },
    ],
  },
];
/** Within thumb reach on a phone. */
const QUICK = ["/admin", "/admin/users", "/admin/reports", "/admin/operations"];

/**
 * Connect Admin. Signed-in staff only; each page also checks its own permission on the server,
 * so the menu is a convenience, not the protection (ADM-AC-03).
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const may = (needs?: StaffAction) => !needs || canStaff(staff.role, needs).allowed;
  const counts = await menuCounts(staff.role);
  const waiting: Record<string, number> = {
    "/admin/reports": counts.reports,
    "/admin/feedback": counts.feedback,
    "/admin/operations": counts.alerts,
  };
  const groups = NAV.map((g) => ({
    items: g.items
      .filter((i) => may(i.needs) && (i.href !== "/admin/staff" || counts.team > 1))
      .map(({ href, label, icon }) => ({ href, label, icon, count: waiting[href] })),
  })).filter((g) => g.items.length > 0);
  return (
    <ResultProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="flex flex-1 text-base">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border-subtle bg-surface px-3 pt-5 pb-3 lg:flex">
          <Link
            href="/admin"
            className="mb-6 flex items-center gap-2.5 self-start rounded-md px-2.5"
          >
            <Logo />
            <span className="border-l border-border pl-2.5 text-[0.9375rem] text-text-2">
              Admin
            </span>
          </Link>
          <SideNav groups={groups} />
          <div className="mt-2 flex items-center gap-3 border-t border-border-subtle px-2 pt-3">
            <Avatar id={staff.id} name={staff.name} size={34} />
            <p className="min-w-0 flex-1 text-sm leading-tight">
              <span className="block truncate font-medium">{staff.name}</span>
              <span className="block truncate text-text-2">
                {STAFF_ROLE_NAMES[staff.role as StaffRole] ?? staff.role}
              </span>
            </p>
            <form action={staffSignOut}>
              <button
                type="submit"
                title="Sign out"
                className="grid size-10 place-items-center rounded-md text-text-2 hover:bg-border-subtle hover:text-text"
              >
                <AdminIcon name="signOut" />
                <span className="sr-only">Sign out</span>
              </button>
            </form>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border-subtle bg-bg px-4 lg:h-16 lg:px-8">
            <Link href="/admin" className="flex items-center gap-2 rounded-md lg:hidden">
              <LogoMark />
              <span className="text-sm font-medium text-text-2">Admin</span>
            </Link>
            {may("view_users") ? (
              <Suspense>
                <FindPerson />
              </Suspense>
            ) : null}
          </header>
          <main
            id="main"
            className="w-full max-w-[100rem] min-w-0 flex-1 px-4 pt-6 pb-28 lg:px-8 lg:pb-16"
          >
            {children}
          </main>
        </div>
      </div>
      <PhoneNav groups={groups} quick={QUICK} signOut={staffSignOut} />
    </ResultProvider>
  );
}
