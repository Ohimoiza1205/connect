import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { mainNav } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b border-border-subtle">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Connect home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden sm:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-md px-3 py-2 text-sm text-text-2 hover:bg-surface hover:text-text"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href="/sign-in"
          className="ml-auto rounded-md border border-border-strong px-3 py-2 text-sm font-medium hover:bg-surface sm:ml-2"
        >
          Sign in
        </Link>
        {/* Small screens: a native disclosure, so the menu works without JavaScript. */}
        <details className="relative sm:hidden">
          <summary className="flex h-10 cursor-pointer list-none items-center rounded-md border border-border px-3 text-sm [&::-webkit-details-marker]:hidden">
            Menu
          </summary>
          <nav
            aria-label="Main"
            className="absolute right-0 z-10 mt-2 w-48 rounded-lg border border-border bg-raised p-1 shadow-lg"
          >
            <ul>
              {mainNav.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block rounded-md px-3 py-2.5 hover:bg-surface">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </details>
      </div>
    </header>
  );
}
