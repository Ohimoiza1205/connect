"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { BackLink } from "./back-link";

const TABS = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/appearance", label: "Text size and colors" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/security", label: "Sign-in and devices" },
  { href: "/settings/privacy", label: "Privacy and data" },
];

/** The name of the page. On a phone, a page inside Settings has the way back instead. */
export function SettingsTop() {
  const inside = usePathname() !== "/settings";
  return (
    <>
      {inside ? (
        <div className="lg:hidden">
          <BackLink href="/settings">Settings</BackLink>
        </div>
      ) : null}
      <h1
        className={cn(
          "text-[1.75rem] leading-tight font-semibold tracking-tight lg:mb-6",
          inside ? "max-lg:sr-only" : "mb-3",
        )}
      >
        Settings
      </h1>
    </>
  );
}

/** Wide screens only: a phone has the list on its own page. */
export function SettingsNav() {
  const path = usePathname().replace(/^\/settings$/, "/settings/profile");
  return (
    <nav aria-label="Settings" className="max-lg:hidden">
      <ul className="flex flex-col gap-1">
        {TABS.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={path === t.href ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full px-4 font-medium",
                path === t.href
                  ? "bg-accent-subtle text-accent-hover"
                  : "text-text-2 hover:bg-surface hover:text-text",
              )}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
