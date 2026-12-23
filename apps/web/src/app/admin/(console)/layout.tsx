import Link from "next/link";
import { Suspense } from "react";
import { staffSignOut } from "@/app/admin/actions";
import { ResultProvider } from "@/components/admin/result";
import { FindPerson, PhoneNav, SideNav } from "@/components/admin/shell";
import { Logo, LogoMark } from "@/components/brand/logo";
import { menuCounts } from "@/server/admin/today";
import { requireStaff } from "@/server/admin/staff-auth";
import {
  canStaff,
  STAFF_ROLE_NAMES,
  type StaffAction,
  type StaffRole,
} from "@/server/policy/staff";

type Entry = { href: string; label: string; needs?: StaffAction };
const NAV: { items: Entry[] }[] = [
  { items: [{ href: "/admin", label: "Today", needs: "view_overview" }] },
  {
    items: [
      { href: "/admin/users", label: "People", needs: "view_users" },
      { href: "/admin/joining", label: "Who can join", needs: "admit_people" },
      { href: "/admin/reports", label: "Reports", needs: "handle_reports" },
      { href: "/admin/signups", label: "Usage", needs: "view_analytics" },
    ],
  },
  {
    items: [
      { href: "/admin/live", label: "Live calls", needs: "view_operations" },
      { href: "/admin/operations", label: "Operations", needs: "view_operations" },
      { href: "/admin/brakes", label: "Pause features", needs: "pull_brakes" },
    ],
  },
  {
    items: [
      { href: "/admin/security", label: "Security", needs: "view_security" },
      { href: "/admin/audit", label: "Audit log", needs: "view_audit" },
      { href: "/admin/legal", label: "Legal", needs: "view_legal" },
    ],
  },
  {
    items: [
      { href: "/admin/staff", label: "Staff", needs: "manage_staff" },
      { href: "/admin/settings", label: "My settings" },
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
    "/admin/operations": counts.alerts,
  };
  const groups = NAV.map((g) => ({
    items: g.items
      .filter((i) => may(i.needs) && (i.href !== "/admin/staff" || counts.team > 1))
      .map(({ href, label }) => ({ href, label, count: waiting[href] })),
  })).filter((g) => g.items.length > 0);
  return (
    <ResultProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 md:px-6">
          <Link href="/admin" className="flex items-center gap-2 rounded-md md:w-48 md:shrink-0">
            <LogoMark className="md:hidden" />
            <Logo className="max-md:hidden" />
            <span className="text-sm text-text-2 max-md:font-medium">Admin</span>
          </Link>
          {may("view_users") ? (
            <Suspense>
              <FindPerson />
            </Suspense>
          ) : (
            <span className="flex-1" />
          )}
          <div className="ml-auto flex items-center gap-4 text-sm max-md:hidden">
            <span className="hidden text-text-2 lg:inline">
              {staff.name}, {STAFF_ROLE_NAMES[staff.role as StaffRole] ?? staff.role}
            </span>
            <form action={staffSignOut}>
              <button
                type="submit"
                className="h-10 whitespace-nowrap text-text-2 underline hover:text-text"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 pt-6 pb-28 md:grid-cols-[11rem_minmax(0,1fr)] md:px-6 md:pt-8 md:pb-12">
        <SideNav groups={groups} />
        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>
      <PhoneNav groups={groups} quick={QUICK} signOut={staffSignOut} />
    </ResultProvider>
  );
}
