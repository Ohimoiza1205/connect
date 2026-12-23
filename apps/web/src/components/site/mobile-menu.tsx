"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { mainNav } from "@/lib/site";

const links = [
  ...mainNav,
  { href: "/sign-in", label: "Sign in" },
  { href: "/sign-up", label: "Create an account" },
];

/**
 * The menu on small screens. A native disclosure, so it opens without JavaScript; with it, the
 * menu also closes after choosing a page, with Escape, and when tapping elsewhere.
 */
export function MobileMenu() {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const close = () => {
      menu.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.open) return;
      close();
      menu.querySelector("summary")?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!menu.contains(e.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <details ref={ref} className="relative md:hidden">
      <summary className="site-menu-button flex h-11 cursor-pointer list-none items-center rounded-lg border border-border px-3.5 text-[0.9375rem] font-medium [&::-webkit-details-marker]:hidden">
        Menu
      </summary>
      <nav
        aria-label="Main"
        className="absolute right-0 z-10 mt-2 w-60 rounded-xl border border-border-subtle bg-white p-2 shadow-[0_24px_48px_-16px_rgba(20,23,28,0.3)]"
      >
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={() => {
                  if (ref.current) ref.current.open = false;
                }}
                className="block rounded-lg px-3 py-3 text-[1.0625rem] hover:bg-surface"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
