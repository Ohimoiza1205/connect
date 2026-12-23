"use client";

import { useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AutoVideo } from "./auto-video";
import { Drawing } from "./lesson/drawing";
import { scenes } from "./lesson/scenes";
import { clips } from "./media";
import { PauseButton } from "./pause-button";

/*
 * One call seen from two places (D-044): by the people in it, and by our own staff. The staff
 * side lists the columns of the live meetings table in Admin (admin/operations), no more and no
 * fewer. When that table changes, this must change with it.
 */

const PEOPLE = [clips.host, clips.lena, clips.sam, clips.ana];

const ROW: { label: string; value: string }[] = [
  { label: "Host", value: clips.host.name },
  { label: "Meeting", value: "kqm-hvtd-rzw" },
  { label: "People", value: String(PEOPLE.length) },
  { label: "Rooms", value: "1" },
  { label: "Started", value: "10:02" },
  { label: "Recording", value: "No" },
];

export function TwoViews() {
  const [staff, setStaff] = useState(false);
  const reduced = usePrefersReducedMotion();
  const tag = useRef<HTMLSpanElement>(null);
  const host = useRef<HTMLElement>(null);

  /** The host's name is the one thing in both views, so it travels from the picture to the row. */
  function show(next: boolean) {
    if (next === staff) return;
    setStaff(next);
    const from = tag.current?.getBoundingClientRect();
    const to = host.current?.getBoundingClientRect();
    if (!next || reduced || !from || !to) return;
    host.current?.animate(
      [
        { transform: `translate(${from.left + 6 - to.left}px, ${from.top - to.top}px)` },
        { transform: "none" },
      ],
      { duration: 620, delay: 120, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
    );
  }

  return (
    <figure className="views" data-staff={staff}>
      <div className="views-bar">
        <div role="group" aria-label="Who is looking" className="views-switch">
          <button type="button" aria-pressed={!staff} onClick={() => show(false)}>
            What you see
          </button>
          <button type="button" aria-pressed={staff} onClick={() => show(true)}>
            What our staff see
          </button>
        </div>
        <PauseButton />
      </div>
      <div className="views-frame">
        <div className="views-call" aria-hidden={staff}>
          <p className="font-semibold">Fractions with Daniel</p>
          <div className="views-faces">
            {PEOPLE.map((c) => (
              <div key={c.id} className="stage-face">
                <AutoVideo clip={c} still={staff} />
                <span ref={c === clips.host ? tag : undefined} className="stage-name">
                  {c.name}
                </span>
              </div>
            ))}
          </div>
          <div className="views-board">
            <Drawing
              scene={scenes.family}
              slices={["you", null, "guest", "guest"]}
              strokes={[]}
              compact
            />
          </div>
        </div>
        <dl className="views-row" aria-hidden={!staff}>
          {ROW.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd ref={r.label === "Host" ? host : undefined}>{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption aria-live="polite">
        {staff
          ? "That is the whole row. Staff can end a call in an emergency. The console has no way to watch it or listen."
          : "A sample call. Everyone in it sees the faces, the title and the board."}
      </figcaption>
    </figure>
  );
}
