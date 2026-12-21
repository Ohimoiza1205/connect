import Link from "next/link";

const tabs = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/security", label: "Sign-in and devices" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/privacy", label: "Privacy and data" },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-8 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h1 className="mb-4 text-2xl font-semibold tracking-tight">Settings</h1>
        <nav aria-label="Settings">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {tabs.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className="block rounded-md px-3 py-2 text-sm text-text-2 hover:bg-surface hover:text-text"
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="min-w-0 max-w-xl">{children}</div>
    </div>
  );
}
