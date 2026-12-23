"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/lib/use-media-query";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { JoinForm } from "../join-form";
import { Stage, type Stop } from "./stage";
import { useLesson } from "./state";

/** Upright phones: the call's board stays pinned while the steps scroll under it. Same as in site.css. */
const PINNED =
  "(min-width: 17rem) and (max-width: 39.9375rem) and (max-aspect-ratio: 3/4) and (min-height: 30em)";

const stops: { title: string; text: string; note?: string }[] = [
  {
    title: "The call ends. The board stays.",
    text: "It saves while you draw, and keeps earlier versions to go back to.",
  },
  {
    title: "Hand it in without leaving.",
    text: "In a class, a whiteboard is homework too. Nothing to photograph, upload or email.",
  },
  {
    title: "Feedback comes back with it.",
    text: "The comment and the work, side by side, where the student left it.",
    note: "A sample comment, written for this page.",
  },
];

/** A team has no homework: its story goes from the saved board straight to the last one. */
const teamStops = stops.slice(0, 1);

/**
 * The top of the home page and its story in one (D-044). Text scrolls on the left; on wide
 * screens the stage on the right stays and changes with it. Without JavaScript, and on narrow
 * screens, every step has its own picture below its text instead.
 */
export function Lesson() {
  const story = useLesson().scene.id === "team" ? teamStops : stops;
  const [stop, setStop] = useState<Stop>(0);
  const pinned = useMediaQuery(PINNED);
  const reduced = usePrefersReducedMotion();
  const steps = useRef<(HTMLElement | null)[]>([]);
  const headings = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);

  // The step shown is the last one that has reached the middle of the screen. Measured on
  // scroll rather than observed, so it is right after any jump, however far.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const slot = pinned ? steps.current[0]?.querySelector(".stage-slot") : null;
      // On a phone a step starts when its heading is about to touch the pinned board.
      // The board is full size until the first step, and as small as in site.css after it.
      const small = Math.min(240, Math.max(184, window.innerHeight * 0.285));
      const line = (i: number) =>
        !slot
          ? window.innerHeight / 2
          : (i === 1 ? slot.getBoundingClientRect().height : small) + 92;
      let next: Stop = 0;
      steps.current.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= line(i)) next = i as Stop;
      });
      setStop((now) => {
        if (now === next) return now;
        // The control that has focus is about to leave the stage: keep the person's place.
        if (stageRef.current?.contains(document.activeElement)) {
          headings.current[next]?.focus({ preventScroll: true });
        }
        return next;
      });
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pinned, story]);

  const goTo = useCallback(
    (to: Stop | "end", wide: boolean) => {
      const behavior = reduced ? "auto" : "smooth";
      if (to === "end") {
        const end = document.querySelector<HTMLElement>(".keepsake");
        end?.scrollIntoView({ behavior, block: wide ? "center" : "start" });
        end?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
        return;
      }
      steps.current[to]?.scrollIntoView({ behavior, block: wide ? "center" : "start" });
      headings.current[to]?.focus({ preventScroll: true });
    },
    [reduced],
  );

  return (
    <section aria-labelledby="hero-title" className="lesson">
      <div className="lesson-text">
        <div
          className="lesson-stop lesson-hero"
          data-stop={0}
          ref={(el) => {
            steps.current[0] = el;
          }}
        >
          <div>
            <h1
              id="hero-title"
              tabIndex={-1}
              ref={(el) => {
                headings.current[0] = el;
              }}
              className="site-h1 outline-none"
            >
              Meet, draw and teach in one place.
            </h1>
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
              Video calls with a shared whiteboard and a classroom built in. Free, with no time
              limit.
            </p>
            <Link
              href="/sign-up?for=meeting"
              className="site-button site-button-lg mt-8 max-sm:w-full"
            >
              Start a meeting
            </Link>
            <div className="mt-7">
              <JoinForm />
              <p className="mt-2 text-[0.9375rem] text-text-2">
                Sent a link? Just tap it.{" "}
                <Link href="/help#practice" className="site-link">
                  Practise first
                </Link>
              </p>
            </div>
          </div>
          <div className="lesson-own">
            <Stage stop={0} boardStop={pinned ? stop : 0} goTo={goTo} />
          </div>
          <p className="lesson-caption">
            The call on this page is a sample. Your drawing stays with you.
          </p>
        </div>
        {story.map((s, i) => {
          const at = (i + 1) as Stop;
          return (
            <div
              key={s.title}
              className="lesson-stop"
              data-stop={at}
              ref={(el) => {
                steps.current[at] = el;
              }}
            >
              <div>
                <h2
                  tabIndex={-1}
                  ref={(el) => {
                    headings.current[at] = el;
                  }}
                  className="site-h2-stop lesson-h2 outline-none"
                >
                  {s.title}
                </h2>
                <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
                  {s.text}
                </p>
                {s.note ? <p className="mt-4 text-[0.8125rem] text-muted">{s.note}</p> : null}
              </div>
              <div className="lesson-own">
                <Stage stop={at} goTo={goTo} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="lesson-stage">
        <div className="lesson-sticky" ref={stageRef}>
          <Stage stop={stop} wide goTo={goTo} />
        </div>
      </div>
    </section>
  );
}
