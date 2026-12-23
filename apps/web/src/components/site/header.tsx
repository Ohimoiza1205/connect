import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { mainNav } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-8 px-5 lg:px-8">
        <Link href="/" aria-label="Connect home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-md px-3 py-2 text-[15px] text-text-2 hover:text-text"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/sign-in"
            className="hidden rounded-md px-3 py-2 text-[15px] text-text-2 hover:text-text sm:block"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="rounded-md bg-accent px-4 py-2 text-[15px] font-medium text-on-accent hover:bg-accent-hover"
          >
            Start free
          </Link>
          {/* Small screens: a native disclosure, so the menu works without JavaScript. */}
          <details className="relative md:hidden">
            <summary className="flex h-10 cursor-pointer list-none items-center rounded-md border border-border px-3 text-sm [&::-webkit-details-marker]:hidden">
              Menu
            </summary>
            <nav
              aria-label="Main"
              className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-border-subtle bg-white p-1.5 shadow-lg"
            >
              <ul>
                {mainNav.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="block rounded-md px-3 py-2.5 hover:bg-surface"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-border-subtle pt-1">
                  <Link href="/sign-in" className="block rounded-md px-3 py-2.5 hover:bg-surface">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/sign-up" className="block rounded-md px-3 py-2.5 hover:bg-surface">
                    Create an account
                  </Link>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

/** One line above the header that says plainly where Connect is today. */
export function SiteNotice() {
  return (
    <div className="border-b border-border-subtle bg-surface">
      <p className="mx-auto max-w-7xl px-5 py-2 text-center text-xs text-text-2 sm:text-sm lg:px-8">
        Connect is in development and not open to the public yet.{" "}
        <Link href="/about" className="font-medium text-accent hover:underline">
          Learn more
        </Link>
      </p>
    </div>
  );
}
