import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * The first thing on Home. It rests on a quiet blue; when it is time to go, or somebody waits at
 * the door, the whole card turns the blue of the button.
 */
export function LeadCard({
  label,
  tone,
  children,
}: {
  label: string;
  tone: "now" | "next" | "quiet";
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-between gap-x-8 gap-y-6 rounded-xl p-6 lg:min-h-41 lg:p-8",
        tone === "now" && "bg-accent text-on-accent",
        tone === "next" && "bg-accent-subtle",
        tone === "quiet" && "bg-surface",
      )}
    >
      {children}
    </section>
  );
}

export function LeadWhen({
  now,
  late,
  children,
}: {
  now?: boolean;
  late?: boolean;
  children: ReactNode;
}) {
  return (
    <p className={cn("font-semibold", late ? "text-danger" : now ? "" : "text-accent-hover")}>
      {children}
    </p>
  );
}

export function LeadTitle({ href, children }: { href: string; children: ReactNode }) {
  return (
    <h2 className="mt-1 text-[1.75rem] leading-[1.1] font-semibold tracking-tight wrap-anywhere lg:text-[2.25rem]">
      <Link href={href} className="hover:underline">
        {children}
      </Link>
    </h2>
  );
}

/** On the blue card the button is the light one. */
export const leadButton = (now: boolean) =>
  cn(
    buttonVariants({ variant: "secondary", size: "lg" }),
    "sm:min-w-36",
    now && "border-transparent bg-bg text-accent hover:border-transparent",
  );
