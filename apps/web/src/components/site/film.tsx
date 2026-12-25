"use client";

import { useRef, useState } from "react";

const FILM = "/media/film";

/**
 * The film about Connect (D-093). Nothing but a still picture is loaded until somebody presses the
 * button, and it never starts by itself, because it has sound. Afterwards the browser's own
 * controls take over: pause, volume, captions, full screen.
 */
export function Film() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  function start() {
    const v = video.current;
    if (!v) return;
    setStarted(true);
    v.focus({ preventScroll: true });
    // If the browser refuses, its own play button is there now.
    v.play().catch(() => {});
  }

  return (
    <div className="film">
      <video
        ref={video}
        controls={started}
        playsInline
        preload="none"
        poster={`${FILM}/poster.webp`}
        width={1920}
        height={1080}
        tabIndex={started ? 0 : -1}
        aria-label="Film: Connect in one minute"
      >
        <source
          src={`${FILM}/connect-film-small.mp4`}
          type="video/mp4"
          media="(max-width: 48rem)"
        />
        <source src={`${FILM}/connect-film.mp4`} type="video/mp4" />
        <track kind="captions" srcLang="en" label="English" src={`${FILM}/captions.en.vtt`} />
      </video>
      {started ? null : (
        <button type="button" onClick={start} className="site-button site-button-lg film-play">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
            <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2Z" />
          </svg>
          Watch with sound
        </button>
      )}
    </div>
  );
}
