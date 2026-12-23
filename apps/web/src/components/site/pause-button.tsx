"use client";

import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

/** Pauses or plays every moving picture on the website (WCAG 2.2.2). Not needed when still. */
export function PauseButton() {
  const paused = useSitePaused();
  const reduced = usePrefersReducedMotion();
  if (reduced) return null;
  return (
    <button type="button" className="stage-tool stage-pause" onClick={() => setSitePaused(!paused)}>
      {paused ? "Play" : "Pause"} <span className="max-sm:sr-only">video</span>
    </button>
  );
}
