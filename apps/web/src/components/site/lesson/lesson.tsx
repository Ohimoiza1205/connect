"use client";

import { useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { Stage, type Stop } from "./stage";
import { useLesson } from "./state";

const TABS = ["Call", "Whiteboard", "Homework", "Feedback"];

/**
 * The sample under the headline (D-044, tabs since D-079): one drawing in a call, saved on its
 * board, handed in and returned. The tabs and the buttons inside the sample move between the four.
 */
export function Lesson() {
  const [stop, setStop] = useState<Stop>(0);
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  // A team has no homework: after the board comes the last one, at the end of the page.
  const tabs = useLesson().scene.id === "team" ? TABS.slice(0, 2) : TABS;

  /** From a button inside the sample, which is gone a moment later: focus goes to the tab. */
  function goTo(to: Stop | "end") {
    if (to === "end") {
      const end = document.querySelector<HTMLElement>(".keepsake");
      end?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      end?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      return;
    }
    setStop(to);
    root.current?.querySelectorAll<HTMLElement>(".showcase-tabs button")[to]?.focus();
  }

  return (
    <div className="showcase" ref={root}>
      <div role="group" aria-label="Parts of the sample" className="showcase-tabs">
        {tabs.map((tab, i) => (
          <button
            key={tab}
            type="button"
            aria-pressed={stop === i}
            onClick={() => setStop(i as Stop)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="showcase-wide">
        <Stage stop={stop} wide goTo={goTo} />
      </div>
      <div className="showcase-narrow">
        <Stage stop={stop} goTo={goTo} />
      </div>
      <p className="mt-4 text-center text-sm text-text-2">Sample call with recorded people</p>
    </div>
  );
}
