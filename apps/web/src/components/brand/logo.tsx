import { cn } from "@/lib/cn";

/** The Connect ring with the dot stepping into its gap (D-014). */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("h-7 w-7 text-accent", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path
        d="M47.32 19.14 A20 20 0 1 0 47.32 44.86"
        fill="none"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <circle cx="50" cy="32" r="5.5" fill="currentColor" />
    </svg>
  );
}

/** Mark plus lowercase wordmark. The text stays real text for screen readers. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-lg font-semibold tracking-tight",
        className,
      )}
    >
      <LogoMark />
      <span>connect</span>
    </span>
  );
}

/**
 * Branded loader for waits over 400 ms (DESIGN_SYSTEM, seamless flow components).
 * Announces its label politely to screen readers.
 */
export function LogoLoader({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center gap-4", className)}
    >
      <svg viewBox="0 0 64 64" className="h-20 w-20 text-accent" aria-hidden="true">
        <g className="connect-loader-turn">
          <circle
            cx="32"
            cy="32"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="104 200"
            transform="rotate(22.5 32 32)"
          />
          <circle cx="50" cy="32" r="4.5" fill="currentColor" />
        </g>
      </svg>
      <span className="font-medium">{label}</span>
    </div>
  );
}
