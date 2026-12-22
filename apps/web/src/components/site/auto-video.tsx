"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { clipPoster, clipSrc, type Clip } from "./media";

/**
 * A short muted clip of a real person (D-042). It plays only while on screen, and never when
 * the person asked their system for reduced motion or paused the site's moving pictures: then
 * it stays on its still poster.
 */
export function AutoVideo({ clip, className }: { clip: Clip; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), {
      rootMargin: "80px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (inView && !reduced && !paused) v.play().catch(() => {});
    else v.pause();
  }, [inView, reduced, paused]);

  return (
    <video
      ref={ref}
      src={clipSrc(clip)}
      poster={clipPoster(clip)}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      className={cn("block size-full object-cover", className)}
    />
  );
}
