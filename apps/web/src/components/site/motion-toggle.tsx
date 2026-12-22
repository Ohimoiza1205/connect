"use client";

import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { cn } from "@/lib/cn";

/** Pauses or plays every moving picture on the website. Hidden with reduced motion. */
export function MotionToggle({ className }: { className?: string }) {
  const paused = useSitePaused();
  const reduced = usePrefersReducedMotion();
  if (reduced) return null;
  return (
    <button
      type="button"
      onClick={() => setSitePaused(!paused)}
      className={cn(
        "rounded-md px-2 py-1 text-xs font-medium text-text-2 hover:bg-surface",
        className,
      )}
    >
      {paused ? "Play moving pictures" : "Pause moving pictures"}
    </button>
  );
}
