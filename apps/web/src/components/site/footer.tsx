import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { footerNav, site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-surface">
      <div className="site-footer mx-auto grid w-full max-w-7xl grid-cols-2 gap-x-6 gap-y-7 px-5 pt-10 pb-8 lg:gap-10 lg:pt-16 lg:pb-10 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))] lg:px-8">
        <div className="col-span-2 lg:col-span-1">
          <Logo />
        </div>
        {footerNav.map((group) => (
          <nav key={group.heading} aria-label={group.heading}>
            <h2 className="mb-2.5 text-sm font-medium text-text">{group.heading}</h2>
            <ul className="lg:space-y-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-block py-1 lg:py-1.5 text-sm text-text-2 hover:text-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <p className="border-t border-border-subtle py-6 text-sm text-text-2">{site.legalStatus}</p>
      </div>
    </footer>
  );
}
