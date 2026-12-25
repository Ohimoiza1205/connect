import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { mainNav } from "@/lib/site";
import { MobileMenu } from "./mobile-menu";
import { ProductsMenu } from "./products-menu";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-row">
        <Link href="/" aria-label="Connect home" className="rounded-md">
          <Logo />
        </Link>
        <nav aria-label="Main" className="site-nav">
          <ProductsMenu />
          <ul>
            {mainNav.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/sign-in" className="site-nav-link hidden sm:block">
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
