"use client";

import Link from "next/link";
import { products } from "@/content/products";
import { mainNav } from "@/lib/site";
import { ProductIcon } from "./products-menu";
import { useClosingDetails } from "./use-closing-details";

const links = [
  ...mainNav,
  { href: "/sign-in", label: "Sign in" },
  { href: "/sign-up", label: "Create an account" },
];

/** The menu on small screens. A native disclosure, so it opens without JavaScript. */
export function MobileMenu() {
  const { ref, close } = useClosingDetails();
  return (
    <details ref={ref} className="phone-menu md:hidden">
      <summary className="site-menu-button">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className="menu-open" d="M4 8h16M4 16h16" />
          <path className="menu-close" d="m6 6 12 12M18 6 6 18" />
        </svg>
        <span className="sr-only">Menu</span>
      </summary>
      <nav aria-label="Main">
        <ul className="phone-menu-products">
          {products.map((p) => (
            <li key={p.slug}>
              <Link href={`/products/${p.slug}`} onClick={close}>
                <ProductIcon slug={p.slug} />
                {p.name}
              </Link>
            </li>
          ))}
        </ul>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} onClick={close}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
