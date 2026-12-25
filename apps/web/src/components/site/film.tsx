"use client";

import { useEffect, useRef, useState } from "react";
import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { onScreen } from "@/lib/on-screen";
import { savesData } from "./auto-video";

const FILM = "/media/film";
/** Without sound the film opens on a face in a call: the moment on the still picture. */
const OPENS_AT = 6.3;

/**
 * The film about Connect (D-093, D-094), from edge to edge. It plays by itself, silently, while it
 * is on screen, and stops when it is not. Sound only comes on when somebody asks for it (browsers
 * allow nothing else), and then the film starts from the beginning. It stays a still picture with
 * reduced motion or Save-Data, until somebody presses play.
 */
export function Film({ describedBy }: { describedBy: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const [sparing, setSparing] = useState(false);
  const [asked, setAsked] = useState(false);
  const [sound, setSound] = useState(false);
  const heard = useRef(false);

  const runs = !paused && (asked || (!reduced && !sparing));
  const play = runs && inView;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const close = new IntersectionObserver(
      (entries) => {
        if (!onScreen(entries)) return;
        setSparing(savesData());
        setNear(true);
      },
      // Close enough to start at once, not so early that it slows the sample call above it.
      { rootMargin: "20% 0px" },
    );
    const seen = new IntersectionObserver((entries) => setInView(onScreen(entries)), {
      threshold: 0.3,
    });
    close.observe(v);
    seen.observe(v);
    return () => {
      close.disconnect();
      seen.disconnect();
    };
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (!play) {
      v.pause();
      return;
    }
    if (v.currentTime === 0 && !heard.current) v.currentTime = OPENS_AT;
    v.play().catch(() => {});
  }, [play]);

  function toggle() {
    setSitePaused(runs);
    setAsked(!runs);
  }

  function toggleSound() {
    const v = video.current;
    if (!v) return;
    v.muted = sound;
    setSound(!sound);
    if (sound) return;
    if (!heard.current) v.currentTime = 0;
    heard.current = true;
    setSitePaused(false);
    setAsked(true);
    // Straight from the press: some browsers allow sound only then.
    v.play().catch(() => {});
  }

  return (
    <div className="film">
      <video
        ref={video}
        muted
        loop
        playsInline
        preload={near && runs ? "auto" : "none"}
        poster={`${FILM}/poster.webp`}
        width={1920}
        height={1080}
        tabIndex={-1}
        aria-label="Film: Connect in one minute"
        aria-describedby={describedBy}
      >
        <source
          src={`${FILM}/connect-film-small.mp4`}
          type="video/mp4"
          media="(max-width: 48rem)"
        />
        <source src={`${FILM}/connect-film.mp4`} type="video/mp4" />
        <track kind="captions" srcLang="en" label="English" src={`${FILM}/captions.en.vtt`} />
      </video>
      <div className="film-tools">
        <button
          type="button"
          onClick={toggle}
          aria-label={runs ? "Pause the film" : "Play the film"}
          className="film-tool"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {runs ? (
              <path d="M9 6v12M15 6v12" />
            ) : (
              <path d="M8.5 6v12l9.5-6z" fill="currentColor" />
            )}
          </svg>
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={sound ? "Turn the sound off" : "Turn the sound on"}
          className="film-tool"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {sound ? (
              <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
            ) : (
              <path d="m16 9.5 5 5M21 9.5l-5 5" />
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}
