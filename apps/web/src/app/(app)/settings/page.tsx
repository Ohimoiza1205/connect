import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { ProfileSection } from "@/components/app/profile-section";
import { LETTERS_COOKIE, THEME_COOKIE, lettersFrom, themeFrom } from "@/lib/theme";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

const LOOK = { light: "Light", dark: "Dark", system: "Same as my device" };
const SIZE = { normal: "", large: ", large text", larger: ", larger text" };

/**
 * On a phone, a plain list that says how each thing is set now. On a wide screen the list is the
 * menu on the left, and this page shows its first entry.
 */
export default async function SettingsPage() {
  const { user } = await requireActiveUser();
  const [jar, devices] = await Promise.all([
    cookies(),
    db().session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
  ]);
  const rows = [
    { href: "/settings/profile", label: "Profile", now: user.name },
    {
      href: "/settings/appearance",
      label: "Text size and colors",
      now:
        LOOK[themeFrom(jar.get(THEME_COOKIE)?.value)] +
        SIZE[lettersFrom(jar.get(LETTERS_COOKIE)?.value)],
    },
    { href: "/settings/notifications", label: "Notifications", now: user.email },
    {
      href: "/settings/security",
      label: "Sign-in and devices",
      now: devices === 1 ? "Only this device" : `${devices} devices`,
    },
    { href: "/settings/privacy", label: "Privacy and data", now: "" },
  ];
  return (
    <>
      <nav aria-label="Settings" className="lg:hidden">
        <ul className="divide-y divide-border-subtle">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex min-h-16 items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{r.label}</span>
                  {r.now ? <span className="block truncate text-text-2">{r.now}</span> : null}
                </span>
                <AppIcon name="chevronRight" className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="max-lg:hidden">
        <ProfileSection user={user} />
      </div>
    </>
  );
}
