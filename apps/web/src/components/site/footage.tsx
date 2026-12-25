"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { shots, type Shot, type ShotName } from "./footage-list";

/** True when the person asked their browser to use less data. */
function savesData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(c?.saveData);
}

/**
 * A recording of the app that plays without sound while it is on screen. The still picture is
 * always there; the film is only fetched when it is needed and allowed to move (reduced motion,
 * Save-Data and the pause button are respected).
 */
export function Footage({
  shot,
  className,
  off,
  eager,
  sizes = "(min-width: 64rem) 60vw, 100vw",
}: {
  shot: ShotName;
  className?: string;
  /** Hidden for now, for example behind another picture. */
  off?: boolean;
  eager?: boolean;
  sizes?: string;
}) {
  const { id, alt, still }: Shot = shots[shot];
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  const [seen, setSeen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const play = seen && !off && !reduced && !paused;

  useEffect(() => {
    const el = box.current;
    if (!el || still) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const now = Boolean(e?.isIntersecting);
        setSeen(now);
        if (now && !savesData()) setWanted(true);
      },
      { rootMargin: "0px 0px 15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [still]);

  const mounted = wanted && !reduced && !still;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (play) v.play().catch(() => {});
    else v.pause();
  }, [play, mounted]);

  return (
    <div ref={box} className={cn("footage", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a picture we serve ourselves, already sized */}
      <img
        src={`/media/app/${id}.webp`}
        srcSet={`/media/app/${id}-small.webp 800w, /media/app/${id}.webp 1600w`}
        sizes={sizes}
        alt={alt}
        width={1600}
        height={900}
        loading={eager ? "eager" : "lazy"}
      />
      {mounted ? (
        <video
          ref={video}
          src={`/media/app/${id}.mp4`}
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}

/** Stops or starts every moving picture on the website (WCAG 2.2.2). */
export function FootagePause({ className }: { className?: string }) {
  const paused = useSitePaused();
  const reduced = usePrefersReducedMotion();
  if (reduced) return null;
  return (
    <button
      type="button"
      className={cn("footage-pause", className)}
      aria-label={paused ? "Play all films" : "Pause all films"}
      onClick={() => setSitePaused(!paused)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
      </svg>
    </button>
  );
}
