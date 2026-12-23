import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { mainNav } from "@/lib/site";
import { MobileMenu } from "./mobile-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="mx-auto flex min-h-16 w-full py-1 max-w-7xl flex-wrap items-center gap-x-3 px-4 sm:gap-8 sm:px-5 lg:px-8">
        <Link href="/" aria-label="Connect home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {mainNav.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-md px-3 py-2 text-[0.9375rem] text-text-2 hover:text-text hover:underline hover:underline-offset-[0.4em]"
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
            className="hidden rounded-md px-3 py-2 text-[0.9375rem] text-text-2 hover:text-text sm:block"
          >
            Sign in
          </Link>
          <Link href="/sign-up" className="site-button site-header-button">
            Start free
          </Link>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

/** One line above the header that says plainly where Connect is today. */
export function SiteNotice() {
  return (
    <aside
      aria-label="Notice"
      className="border-b border-border-subtle bg-surface px-5 py-2 text-center text-[0.8125rem] text-text-2"
    >
      Connect is not open to the public yet.{" "}
      <Link href="/about" className="site-link">
        Where we are
      </Link>
    </aside>
  );
}
