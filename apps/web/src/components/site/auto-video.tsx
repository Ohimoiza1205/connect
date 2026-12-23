"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { clipPoster, clipSrc, type Clip } from "./media";

/** True when the person asked their browser to use less data. */
function savesData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(c?.saveData);
}

/**
 * A short muted clip of a real person (D-042). The still picture is always there; the video is
 * only added, and only downloaded, once the clip is on screen and allowed to move. It never
 * loads with reduced motion, with Save-Data, or while the site's moving pictures are paused.
 */
export function AutoVideo({
  clip,
  className,
  eager,
  still,
}: {
  clip: Clip;
  className?: string;
  eager?: boolean;
  /** Keep to the still picture, for example while this clip is hidden. */
  still?: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  const [inView, setInView] = useState(false);
  const [wanted, setWanted] = useState(false);
  const play = inView && !still && !reduced && !paused;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const seen = Boolean(e?.isIntersecting);
      setInView(seen);
      if (seen && !savesData()) setWanted(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const mounted = wanted && !reduced;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (play) v.play().catch(() => {});
    else v.pause();
  }, [play, mounted]);

  return (
    <span ref={box} aria-hidden="true" className={cn("relative block size-full", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- poster frame we serve ourselves, already sized */}
      <img
        src={clipPoster(clip)}
        alt=""
        width={640}
        height={360}
        loading={eager ? "eager" : "lazy"}
        className="absolute inset-0 size-full object-cover"
      />
      {mounted ? (
        <video
          ref={video}
          src={clipSrc(clip)}
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </span>
  );
}
