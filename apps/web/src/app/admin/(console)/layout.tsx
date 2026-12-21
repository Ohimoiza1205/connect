import Link from "next/link";
import { staffSignOut } from "@/app/admin/actions";
import { Logo } from "@/components/brand/logo";
import { requireStaff } from "@/server/admin/staff-auth";
import {
  canStaff,
  STAFF_ROLE_NAMES,
  type StaffAction,
  type StaffRole,
} from "@/server/policy/staff";

const NAV: { href: string; label: string; needs?: StaffAction }[] = [
  { href: "/admin", label: "Overview", needs: "view_overview" },
  { href: "/admin/users", label: "People", needs: "view_users" },
  { href: "/admin/signups", label: "Sign-ups", needs: "view_analytics" },
  { href: "/admin/reports", label: "Reports", needs: "handle_reports" },
  { href: "/admin/operations", label: "Operations", needs: "view_operations" },
  { href: "/admin/security", label: "Security", needs: "view_security" },
  { href: "/admin/audit", label: "Audit log", needs: "view_audit" },
  { href: "/admin/flags", label: "Feature flags", needs: "manage_flags" },
  { href: "/admin/legal", label: "Legal", needs: "view_legal" },
  { href: "/admin/staff", label: "Staff", needs: "manage_staff" },
  { href: "/admin/settings", label: "My settings" },
];

/**
 * Connect Admin. Signed-in staff only; each page also checks its own permission on the server,
 * so the menu is a convenience, not the protection (ADM-AC-03).
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const items = NAV.filter((n) => !n.needs || canStaff(staff.role, n.needs).allowed);
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-5">
          <Link href="/admin" className="flex items-center gap-2 rounded-md">
            <Logo />
            <span className="rounded-sm border border-border px-1.5 py-0.5 text-xs font-medium text-text-2">
              Admin
            </span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-text-2 sm:inline">
              {staff.name}, {STAFF_ROLE_NAMES[staff.role as StaffRole] ?? staff.role}
            </span>
            <form action={staffSignOut}>
              <button type="submit" className="text-text-2 underline hover:text-text">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-5 py-8 md:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="Admin">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {items.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="block rounded-md px-3 py-2 text-sm text-text-2 hover:bg-surface hover:text-text"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>
    </>
  );
}
