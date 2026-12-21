import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Standard top of a website page: a small label, one h1 and an optional lead paragraph. */
export function PageIntro({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-border-subtle">
      <div className="mx-auto w-full max-w-7xl px-5 pt-16 pb-12 sm:pt-20 lg:px-8">
        {eyebrow ? <p className="mb-3 text-sm font-medium text-accent">{eyebrow}</p> : null}
        <h1 className="max-w-3xl text-4xl font-semibold tracking-[-0.025em] text-balance sm:text-5xl">
          {title}
        </h1>
        {lead ? <p className="mt-5 max-w-2xl text-lg text-text-2 text-pretty">{lead}</p> : null}
        {children}
      </div>
    </div>
  );
}

export function Section({
  title,
  id,
  children,
  className,
}: {
  title?: string;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-7xl px-5 py-12 lg:px-8", className)}>
      {title ? <h2 className="mb-5 text-2xl font-semibold tracking-tight">{title}</h2> : null}
      {children}
    </section>
  );
}

/** Readable text column for long copy. */
export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "max-w-[68ch] space-y-4 text-text-2 [&_a]:text-accent [&_a]:underline [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-text [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5",
        className,
      )}
    >
      {children}
    </div>
  );
}

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  neutral: "bg-surface text-text-2 border-border",
  accent: "bg-accent-subtle text-text border-accent/40",
  success: "bg-success-subtle text-text border-success/40",
  warning: "bg-warning-subtle text-text border-warning/40",
  danger: "bg-danger-subtle text-text border-danger/40",
};

/** Small status label. Colour is never the only signal: the text carries the meaning. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClass[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Notice box for important caveats, such as draft status. */
export function Notice({
  tone = "warning",
  title,
  children,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div role="note" className={cn("rounded-lg border px-4 py-3", toneClass[tone])}>
      <p className="font-semibold">{title}</p>
      {children ? <div className="mt-1 text-sm text-text-2">{children}</div> : null}
    </div>
  );
}
