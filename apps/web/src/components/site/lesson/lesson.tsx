"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { JoinForm } from "../join-form";
import { Stage, type Stop } from "./stage";

const stops: { title: string; text: string; note?: string }[] = [
  {
    title: "The call ends. The board stays.",
    text: "It saves while you draw. Go back to an earlier version whenever you like.",
  },
  {
    title: "Hand it in without leaving.",
    text: "In a class, a whiteboard is homework too. No photos, no uploads, no second app.",
  },
  {
    title: "Feedback comes back with it.",
    text: "The comment and the work, side by side, where the student left it.",
    note: "A sample comment, written for this page.",
  },
];

/**
 * The top of the home page and its story in one (D-044). Text scrolls on the left; on wide
 * screens the stage on the right stays and changes with it. Without JavaScript, and on narrow
 * screens, every step has its own picture below its text instead.
 */
export function Lesson() {
  const [stop, setStop] = useState<Stop>(0);
  const reduced = usePrefersReducedMotion();
  const steps = useRef<(HTMLElement | null)[]>([]);
  const headings = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setStop(Number((e.target as HTMLElement).dataset.stop) as Stop);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const el of steps.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const goTo = useCallback(
    (to: Stop, wide: boolean) => {
      const behavior = reduced ? "auto" : "smooth";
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
            <h1 id="hero-title" className="site-h1">
              Meet, draw and teach in one place.
            </h1>
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
              Video calls with a shared whiteboard and a classroom built in. Free, in your browser.
            </p>
            <Link href="/sign-up" className="site-button site-button-lg mt-8 max-sm:w-full">
              Start a meeting
            </Link>
            <div className="mt-7">
              <JoinForm />
            </div>
          </div>
          <div className="lesson-own">
            <Stage stop={0} goTo={goTo} />
          </div>
          <p className="lesson-caption">A sample call. Nothing you draw leaves this page.</p>
        </div>
        {stops.map((s, i) => {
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
                  className="site-h2-stop outline-none"
                >
                  {s.title}
                </h2>
                <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
                  {s.text}
                </p>
                {s.note ? <p className="mt-4 text-[13px] text-muted">{s.note}</p> : null}
              </div>
              <div className="lesson-own">
                <Stage stop={at} goTo={goTo} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="lesson-stage">
        <div className="lesson-sticky">
          <Stage stop={stop} wide goTo={goTo} />
        </div>
      </div>
    </section>
  );
}
