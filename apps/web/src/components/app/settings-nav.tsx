"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/appearance", label: "Appearance" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/security", label: "Sign-in and devices" },
  { href: "/settings/privacy", label: "Privacy and data" },
];

export function SettingsNav() {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="max-lg:-mx-5 max-lg:overflow-x-auto max-lg:px-5">
      <ul className="flex gap-1 lg:flex-col">
        {TABS.map((t) => (
          <li key={t.href} className="shrink-0">
            <Link
              href={t.href}
              aria-current={path === t.href ? "page" : undefined}
              className={cn(
                "flex h-11 items-center rounded-md px-3 font-medium whitespace-nowrap",
                path === t.href
                  ? "bg-accent-subtle text-accent"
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
