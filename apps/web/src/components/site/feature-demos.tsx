"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AutoVideo } from "./auto-video";
import { Drawing } from "./lesson/drawing";
import { penPath, type Point, type Slices } from "./lesson/drawing-model";
import { scenes } from "./lesson/scenes";
import { usePenKeys } from "./lesson/use-pen-keys";
import { clips } from "./media";
import { PauseButton } from "./pause-button";

/*
 * Things to try on the features page (D-044). Each one behaves like the real feature and uses
 * its words, but runs in the page only: nothing is recorded, stored or sent.
 */

/** True while the element is on screen, so timers never run out of sight. */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(Boolean(e?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

/* Captions ------------------------------------------------------------------------------- */

const SENTENCE =
  "Today we will look at fractions. Open the board and draw a circle cut into four equal parts.".split(
    " ",
  );

export function CaptionsDemo() {
  const [on, setOn] = useState(true);
  const [step, setStep] = useState(SENTENCE.length);
  const [ref, seen] = useOnScreen<HTMLDivElement>();
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  const running = on && seen && !reduced && !paused;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setStep((n) => (n + 1) % (SENTENCE.length + 8)), 280);
    return () => window.clearInterval(id);
  }, [running]);

  const line = SENTENCE.slice(0, Math.min(step, SENTENCE.length)).slice(-8).join(" ");
  return (
    <figure ref={ref} className="demo">
      <div className="demo-stage aspect-[16/11] sm:aspect-video">
        <AutoVideo clip={clips.teacher} eager />
        {on ? (
          <p className="demo-caption" aria-hidden="true">
            <span className="block text-xs font-medium opacity-80">{clips.teacher.name}</span>
            {line || "\u00a0"}
          </p>
        ) : null}
      </div>
      <div className="demo-bar">
        <button
          type="button"
          aria-pressed={on}
          onClick={() => setOn(!on)}
          className="site-button site-button-quiet"
        >
          {on ? "Turn captions off" : "Turn captions on"}
        </button>
        <PauseButton />
      </div>
      <figcaption>
        Captions are made on the speaker&apos;s own device, if their browser can. Everyone else just
        reads.
      </figcaption>
    </figure>
  );
}

/* Breakout rooms ------------------------------------------------------------------------- */

const GROUP = [clips.host, clips.lena, clips.sam, clips.ana, clips.leo, clips.teacher];

export function RoomsDemo() {
  const [split, setSplit] = useState(false);
  return (
    <figure className="demo">
      <div className="demo-stage rooms aspect-[16/11] sm:aspect-video" data-split={split}>
        {[1, 2, 3].map((r) => (
          <span key={r} aria-hidden="true" className="room">
            Room {r}
          </span>
        ))}
        {GROUP.map((c, i) => (
          <span
            key={c.id}
            aria-hidden="true"
            className="room-person"
            style={{
              left: split ? `${4 + (i % 3) * 32 + 2}%` : `${2.5 + (i % 3) * 32}%`,
              top: split ? `${i < 3 ? 17 : 56}%` : `${i < 3 ? 4 : 51.5}%`,
              width: split ? "24%" : "31%",
              height: split ? "35%" : "44.5%",
              transitionDelay: `${i * 35}ms`,
            }}
          >
            <AutoVideo clip={c} still />
          </span>
        ))}
      </div>
      <div className="demo-bar">
        <button type="button" className="site-button" onClick={() => setSplit(!split)}>
          {split ? "Bring everyone back" : "Open rooms"}
        </button>
      </div>
      <figcaption>
        Up to 50 rooms. Move people, message every room, and bring everyone back.
      </figcaption>
      <p className="sr-only" aria-live="polite">
        {split ? "Six people are now in three rooms." : ""}
      </p>
    </figure>
  );
}

/* Whiteboard pad -------------------------------------------------------------------------- */

const COLOURS = [
  { name: "Black", value: "#14171c" },
  { name: "Blue", value: "#1d5bd6" },
  { name: "Green", value: "#1e7f4f" },
  { name: "Red", value: "#c8302a" },
];
type Line = { d: string; colour: string; width: number };

/** A small real drawing pad. Pressing harder with a stylus gives a thicker line. */
export function PadDemo() {
  const [lines, setLines] = useState<Line[]>([]);
  const [live, setLive] = useState<Line | null>(null);
  const [colour, setColour] = useState(COLOURS[1]!);
  const svg = useRef<SVGSVGElement>(null);
  const points = useRef<Point[]>([]);
  const width = useRef(4);
  const pointer = useRef<number | null>(null);

  function at(e: PointerEvent): Point | null {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    const p = at(e);
    if (!e.isPrimary || e.button !== 0 || !p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current = e.pointerId;
    points.current = [p];
    width.current = e.pointerType === "pen" ? 2 + e.pressure * 7 : 4;
    setLive({ d: penPath([p]), colour: colour.value, width: width.current });
  }
  function move(e: PointerEvent) {
    if (pointer.current !== e.pointerId) return;
    if (e.buttons === 0) return up(e);
    const p = at(e);
    if (!p) return;
    if (e.pointerType === "pen") width.current = Math.max(width.current, 2 + e.pressure * 7);
    points.current.push(p);
    setLive({ d: penPath(points.current), colour: colour.value, width: width.current });
  }
  function up(e: PointerEvent) {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    if (live) setLines((l) => [...l.slice(-199), live]);
    points.current = [];
    setLive(null);
  }

  const keys = usePenKeys({
    start: { x: 600, y: 380 },
    bounds: { left: 12, right: 1188, top: 12, bottom: 548 },
    step: 14,
    busy: () => pointer.current !== null,
    onLine: (line) => setLive({ d: penPath(line), colour: colour.value, width: 4 }),
    onLift: (line) => {
      setLines((l) => [...l.slice(-199), { d: penPath(line), colour: colour.value, width: 4 }]);
      setLive(null);
    },
  });

  return (
    <figure className="demo">
      <div className="demo-stage demo-pad">
        <svg
          ref={svg}
          viewBox="0 0 1200 560"
          role="group"
          aria-label={
            lines.length
              ? `Your drawing, ${lines.length} ${lines.length === 1 ? "line" : "lines"}`
              : "An empty board to draw on"
          }
          className="pad"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          {lines.length === 0 && !live ? (
            <g className="pad-hint">
              <text x={600} y={286} textAnchor="middle" className="drawing-hand">
                Draw something here
              </text>
              <path d="M432 316C520 304 640 324 772 308" />
            </g>
          ) : null}
          {[...lines, ...(live ? [live] : [])].map((l, i) => (
            <path key={i} d={l.d} stroke={l.colour} strokeWidth={l.width} />
          ))}
          <rect
            width={1200}
            height={560}
            fill="transparent"
            className="pen-surface"
            {...keys.surface}
          />
          {keys.hand ? (
            <circle
              aria-hidden="true"
              cx={keys.hand.at.x}
              cy={keys.hand.at.y}
              r={keys.hand.down ? 8 : 12}
              className="pen-hand"
              data-down={keys.hand.down || undefined}
            />
          ) : null}
        </svg>
      </div>
      <div className="demo-bar">
        <div role="group" aria-label="Pen colour" className="flex gap-1.5">
          {COLOURS.map((c) => (
            <button
              key={c.name}
              type="button"
              aria-pressed={c === colour}
              onClick={() => setColour(c)}
              className="pad-colour"
            >
              <span aria-hidden="true" style={{ background: c.value }} />
              <span className="sr-only">{c.name}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            className="stage-tool"
            disabled={lines.length === 0}
            onClick={() => setLines((l) => l.slice(0, -1))}
          >
            Undo
          </button>
          <button
            type="button"
            className="stage-tool"
            disabled={lines.length === 0}
            onClick={() => setLines([])}
          >
            Clear
          </button>
        </div>
      </div>
      <figcaption>
        This pad is only a taste. The real board adds shapes, text, worksheets to write on, and
        other people. What you draw here stays on this page.{" "}
        <Link href="/draw" className="site-link">
          Draw something for someone
        </Link>
      </figcaption>
    </figure>
  );
}

/* Marking ---------------------------------------------------------------------------------- */

const WORK: { name: string; slices: Slices; note: string }[] = [
  { name: "Leo", slices: ["guest", null, "guest", "guest"], note: "Three quarters. Well done." },
  { name: "Mei", slices: [null, null, "guest", "guest"], note: "That is one half. One more." },
  { name: "Sam", slices: ["guest", "guest", "guest", null], note: "Right, and neatly drawn." },
];
const OUT_OF = 5;
const FIRST = [5, 3, 5];

/** The comment goes with the points, so that nobody gets nothing and "Well done". */
function commentFor(i: number, points: number) {
  if (points === FIRST[i]) return WORK[i]!.note;
  if (points === OUT_OF) return "Exactly right.";
  return points < 2 ? "Let us look at this one together." : "Nearly. Look at the circle again.";
}

/** A tick as a teacher writes it, with its corner where the pen came down. */
const tick = (at: Point): Point[] =>
  [
    [-13, -11],
    [-7, -5],
    [0, 4],
    [9, -14],
    [22, -34],
  ].map(([x, y]) => ({ x: at.x + x!, y: at.y + y! }));
const MAX_MARKS = 60;
/** One piece of work is already ticked, so the board says what it is for. */
const MARKS: (readonly Point[])[][] = [[tick({ x: 262, y: 312 })], [], []];

/** The teacher's side of the homework from the home page: open work, give points, return it. */
export function MarkingDemo() {
  const [open, setOpen] = useState(0);
  const [points, setPoints] = useState(FIRST);
  const [returned, setReturned] = useState([false, false, false]);
  const [marks, setMarks] = useState(MARKS);
  const [tool, setTool] = useState<"Tick" | "Pen">("Tick");
  const work = WORK[open]!;

  /** Changing anything means it has to be returned again, as in Connect. */
  function mark(change: (now: (readonly Point[])[]) => (readonly Point[])[]) {
    setMarks((m) => m.map((v, i) => (i === open ? change(v) : v)));
    setReturned((r) => r.map((v, i) => (i === open ? false : v)));
  }

  return (
    <figure className="demo">
      <div className="marking">
        <table>
          <caption>Fractions homework</caption>
          <thead>
            <tr>
              <th scope="col">Student</th>
              <th scope="col">Points</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {WORK.map((w, i) => (
              <tr key={w.name} data-open={i === open}>
                <th scope="row">
                  <button type="button" aria-pressed={i === open} onClick={() => setOpen(i)}>
                    {w.name}
                  </button>
                </th>
                <td className="tabular-nums">
                  {returned[i] ? `${points[i]}/${OUT_OF}` : "None yet"}
                </td>
                <td className={cn(returned[i] ? "text-success" : "text-text-2")}>
                  {returned[i] ? "Returned" : "Turned in"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="marking-work">
          <div className="min-w-0">
            <div className="marking-board">
              <Drawing
                scene={scenes.family}
                slices={work.slices}
                strokes={marks[open]!.map((points, id) => ({ id, points, d: penPath(points) }))}
                compact
                interactive={{
                  tool: "pen",
                  tap: tool === "Tick",
                  onSlice: () => {},
                  onStroke: (points) =>
                    mark((now) =>
                      now.length < MAX_MARKS
                        ? [...now, tool === "Tick" ? tick(points[points.length - 1]!) : points]
                        : now,
                    ),
                }}
              />
            </div>
            <div
              role="group"
              aria-label={`Write on ${work.name}'s whiteboard`}
              className="mt-2 flex flex-wrap gap-1"
            >
              {(["Tick", "Pen"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className="stage-tool"
                  aria-pressed={tool === t}
                  onClick={() => setTool(t)}
                >
                  {t}
                </button>
              ))}
              <button
                type="button"
                className="stage-tool"
                aria-label="Undo mark"
                disabled={marks[open]!.length === 0}
                onClick={() => mark((now) => now.slice(0, -1))}
              >
                Undo
              </button>
            </div>
          </div>
          <div>
            <p className="font-semibold">{work.name}&apos;s whiteboard</p>
            <p className="mt-2 text-text-2">{commentFor(open, points[open]!)}</p>
            <div role="group" aria-label="Points" className="marking-points">
              {Array.from({ length: OUT_OF + 1 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={points[open] === n}
                  onClick={() => {
                    setPoints((p) => p.map((v, i) => (i === open ? n : v)));
                    setReturned((r) => r.map((v, i) => (i === open ? false : v)));
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="site-button mt-5"
              disabled={returned[open]}
              onClick={() => setReturned((r) => r.map((v, i) => (i === open ? true : v)))}
            >
              {returned[open] ? "Returned" : `Return to ${work.name}`}
            </button>
          </div>
        </div>
      </div>
      <figcaption>
        A sample class. Tick and write on the work itself. Students see it only once you return it.
      </figcaption>
    </figure>
  );
}
