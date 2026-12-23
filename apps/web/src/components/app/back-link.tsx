import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon } from "./icons";

/** The way up to the page this one belongs to. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-2 mb-2 inline-flex h-11 items-center gap-1 rounded-md px-1 font-medium text-text-2 hover:text-text"
    >
      <AppIcon name="chevronLeft" />
      {children}
    </Link>
  );
}
