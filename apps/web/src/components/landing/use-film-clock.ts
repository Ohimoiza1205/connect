"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

declare global {
  interface Window {
    /** Set only on `?record` URLs, for scripts/record-film.mjs. */
    __connectFilm?: { duration: number; seek: (t: number) => void };
  }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Drives a looping film: time advances only while the film is on screen, the tab is visible and
 * the viewer has not paused. With reduced motion the film starts paused on `stillAt`.
 */
export function useFilmClock(
  ref: RefObject<HTMLElement | null>,
  duration: number,
  stillAt: number,
) {
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(0);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  // Frame-exact export (scripts/record-film.mjs): the clock stands still and the script seeks.
  const [recording] = useState(
    () =>
      typeof window !== "undefined" && new URLSearchParams(window.location.search).has("record"),
  );
  const tRef = useRef(0);

  const paused = userPaused ?? reduced;
  const running = !paused && onScreen && !recording;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(!!entry?.isIntersecting), {
      threshold: 0.15,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.visibilityState === "visible") {
        tRef.current = (tRef.current + dt) % duration;
        setT(tRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, duration]);

  const seek = useCallback(
    (to: number) => {
      const v = ((to % duration) + duration) % duration;
      tRef.current = v;
      setT(v);
      // Seeking from the still frame starts from where the viewer chose.
      setUserPaused((p) => p ?? reduced);
    },
    [duration, reduced],
  );

  useEffect(() => {
    if (!recording) return;
    window.__connectFilm = { duration, seek };
    return () => {
      delete window.__connectFilm;
    };
  }, [recording, duration, seek]);

  // Reduced motion and nothing chosen yet: hold a still frame that tells the whole story.
  const showStill = reduced && userPaused === null && !recording;

  return {
    t: showStill ? stillAt : t,
    paused,
    reduced,
    seek,
    toggle: () => setUserPaused(!paused),
  };
}

/** Adds `.reveal-ready` then `.is-in` to a section when it scrolls into view (once). */
export function useReveal<T extends HTMLElement>(ref: RefObject<T | null>, threshold = 0.2) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
}
