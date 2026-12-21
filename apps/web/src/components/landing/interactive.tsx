"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion, useReveal } from "./use-film-clock";

/** Fades and lifts its [data-reveal] children in when it scrolls into view. */
export function Reveal({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "section" | "ul" | "ol";
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref);
  return (
    // The ref type is shared by every allowed tag.
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}

/** A link that leans toward the pointer (fine pointers only, never with reduced motion). */
export function MagneticLink({ className, children, ...props }: ComponentProps<typeof Link>) {
  const ref = useRef<HTMLAnchorElement>(null);
  const reduced = usePrefersReducedMotion();
  const [offset, setOffset] = useState<[number, number]>([0, 0]);

  function onMove(e: ReactPointerEvent<HTMLAnchorElement>) {
    if (reduced || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setOffset([
      (e.clientX - (r.left + r.width / 2)) * 0.22,
      (e.clientY - (r.top + r.height / 2)) * 0.3,
    ]);
  }

  return (
    <Link
      ref={ref}
      {...props}
      onPointerMove={onMove}
      onPointerLeave={() => setOffset([0, 0])}
      className={cn("inline-flex", className)}
      style={{
        transform: `translate(${offset[0]}px, ${offset[1]}px)`,
        transition: "transform 260ms cubic-bezier(0.16, 1, 0.3, 1), background-color 120ms",
      }}
    >
      <span
        className="inline-flex items-center gap-2"
        style={{ transform: `translate(${offset[0] * 0.35}px, ${offset[1] * 0.35}px)` }}
      >
        {children}
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------------------------------- */
/* Meet chapter: make a meeting, then switch views.                                          */
/* ---------------------------------------------------------------------------------------- */

const SAMPLE_CODE = "kpw-qrsz-tna";
const tilesColors = ["#6b9bff", "#4cc38a", "#f0a848", "#d29bf5"];

export function MeetDemo() {
  const [state, setState] = useState<"idle" | "making" | "ready">("idle");
  const [view, setView] = useState<"gallery" | "speaker">("gallery");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function make() {
    setState("making");
    timer.current = window.setTimeout(() => setState("ready"), 700);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(SAMPLE_CODE);
    } catch {
      // Clipboard can be blocked; the confirmation still explains what would happen.
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  // Positions in percent of the mini stage, so the tiles glide between layouts.
  const layout =
    view === "gallery"
      ? [
          [0, 0, 49, 49],
          [51, 0, 49, 49],
          [0, 51, 49, 49],
          [51, 51, 49, 49],
        ]
      : [
          [0, 0, 74, 100],
          [76, 0, 24, 32],
          [76, 34, 24, 32],
          [76, 68, 24, 32],
        ];

  return (
    <div className="rounded-xl bg-[#0a1d4d] p-4 text-[#eef3ff] ring-1 ring-white/10 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={make}
          disabled={state === "making"}
          className="h-11 rounded-md bg-[#eef3ff] px-5 font-semibold text-[#0a1d4d] transition-transform duration-100 hover:bg-white active:scale-[0.96] disabled:opacity-70"
        >
          {state === "idle" ? "New meeting" : state === "making" ? "Setting up..." : "New meeting"}
        </button>

        <div
          role="radiogroup"
          aria-label="Meeting view"
          className="relative grid grid-cols-2 rounded-md bg-white/10 p-1 text-sm"
        >
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded bg-[#eef3ff] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ transform: view === "speaker" ? "translateX(100%)" : "none" }}
          />
          {(["gallery", "speaker"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                "relative z-10 h-9 rounded px-4 capitalize transition-colors",
                view === v ? "text-[#0a1d4d]" : "text-[#c9d6f7] hover:text-white",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-lg bg-[#071437]">
        {layout.map(([x, y, w, h], i) => (
          <div
            key={i}
            className="absolute grid place-items-center rounded-md bg-[#13285e] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
          >
            <span
              className="grid aspect-square w-[28%] max-w-16 min-w-6 place-items-center rounded-full"
              style={{ background: tilesColors[i] }}
            />
          </div>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 min-h-[3.25rem]">
        {state === "ready" ? (
          <div className="connect-step flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm text-[#c9d6f7]">Your meeting link (sample):</span>
            <code className="rounded bg-white/10 px-2 py-1 font-mono text-sm">
              /m/{SAMPLE_CODE}
            </code>
            <button
              type="button"
              onClick={copy}
              className="h-9 rounded-md border border-white/30 px-3 text-sm hover:bg-white/10"
            >
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-[#c9d6f7]">
            Press New meeting. In Connect that is all it takes to get a link to send.
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------- */
/* Whiteboard chapter: a real little drawing pad.                                            */
/* ---------------------------------------------------------------------------------------- */

const inks = [
  { name: "Black", value: "#1b1d21" },
  { name: "Blue", value: "#1d5bd6" },
  { name: "Red", value: "#c8302a" },
  { name: "Green", value: "#1e7f4f" },
];

export function DrawPad() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ink, setInk] = useState(inks[1]!.value);
  const [drawn, setDrawn] = useState(false);
  const last = useRef<{ x: number; y: number; w: number } | null>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Resizing clears the pad, so only resize when the size really changed.
      if (c.width !== Math.round(r.width * dpr)) {
        c.width = Math.round(r.width * dpr);
        c.height = Math.round(r.height * dpr);
        c.getContext("2d")?.scale(dpr, dpr);
        setDrawn(false);
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  function point(e: ReactPointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const pressure = e.pointerType === "pen" ? Math.max(e.pressure, 0.1) : 0.5;
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: 1.5 + pressure * 5 };
  }

  function down(e: ReactPointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = point(e);
    setDrawn(true);
    move(e);
  }

  function move(e: ReactPointerEvent<HTMLCanvasElement>) {
    const ctx = canvas.current?.getContext("2d");
    const from = last.current;
    if (!ctx || !from) return;
    const to = point(e);
    ctx.strokeStyle = ink;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = (from.w + to.w) / 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
  }

  function clear() {
    const c = canvas.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setDrawn(false);
  }

  return (
    <div className="rounded-xl bg-[#fffdf8] p-3 shadow-[0_1px_0_#d9cfb8,0_20px_50px_-25px_rgba(60,40,10,.35)] ring-1 ring-[#e3d9c2]">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <div role="radiogroup" aria-label="Pen colour" className="flex gap-1.5">
          {inks.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={ink === c.value}
              aria-label={c.name}
              onClick={() => setInk(c.value)}
              className={cn(
                "grid h-9 w-9 place-items-center rounded-md transition-transform active:scale-90",
                ink === c.value ? "bg-[#efe6d2]" : "hover:bg-[#f5eee0]",
              )}
            >
              <span className="h-4.5 w-4.5 rounded-full" style={{ background: c.value }} />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={clear}
          className="h-9 rounded-md px-3 text-sm text-[#3d3a33] hover:bg-[#f5eee0]"
        >
          Clear
        </button>
      </div>
      <div className="relative">
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={(e) => last.current && move(e)}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
          aria-label="Practice drawing pad. Draw with a mouse, finger or stylus."
          role="img"
          className="block aspect-[4/3] w-full cursor-crosshair touch-none rounded-lg bg-[radial-gradient(#e6dcc6_1px,transparent_1px)] [background-size:18px_18px]"
        />
        <p
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 grid place-items-center font-[family-name:var(--font-hand)] text-3xl text-[#b9ad92] transition-opacity duration-300",
            drawn ? "opacity-0" : "opacity-100",
          )}
        >
          go on, draw something
        </p>
      </div>
      <p className="px-1 pt-2 text-xs text-[#5c5545]">
        Practice pad. What you draw here stays on your device.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------- */
/* Classroom chapter: a preview card with a squash toggle and a rolling count.               */
/* ---------------------------------------------------------------------------------------- */

export function AssignmentPreview() {
  const [done, setDone] = useState(false);
  const [squash, setSquash] = useState(false);

  function toggle() {
    setDone((d) => !d);
    setSquash(true);
    window.setTimeout(() => setSquash(false), 160);
  }

  return (
    <div className="rounded-xl bg-[#f3fbf6] p-5 text-[#0f2a20] shadow-[0_30px_60px_-30px_rgba(0,0,0,.5)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-[#3b5c4e]">Year 8 Maths · Due Friday</p>
          <p className="mt-1 text-lg font-semibold">Worksheet 3: linear equations</p>
        </div>
        <span className="shrink-0 rounded bg-[#d7efe2] px-2 py-0.5 text-xs font-medium text-[#1e5a40]">
          Sample
        </span>
      </div>
      <ul className="mt-4 space-y-2 text-sm text-[#2b4a3d]">
        <li>Questions 1 to 12, show your working</li>
        <li>Upload a photo or draw on the attached board</li>
      </ul>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#d2e6da] pt-4">
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <button
            type="button"
            role="switch"
            aria-checked={done}
            onClick={toggle}
            className={cn(
              "relative h-7 w-12 rounded-full transition-colors duration-200",
              done ? "bg-[#1e7f4f]" : "bg-[#b9cfc3]",
            )}
          >
            <span
              className="absolute top-1 left-1 h-5 rounded-full bg-white shadow transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{
                width: squash ? 26 : 20,
                transform: done ? `translateX(${squash ? 14 : 20}px)` : "none",
              }}
            />
          </button>
          Mark as handed in
        </label>
        <p className="text-sm text-[#3b5c4e]" aria-live="polite">
          <span className="inline-flex h-[1.25em] overflow-hidden align-bottom font-semibold tabular-nums text-[#0f2a20]">
            <span
              className="flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ transform: done ? "translateY(-50%)" : "none" }}
            >
              <span aria-hidden={done}>17</span>
              <span aria-hidden={!done}>18</span>
            </span>
          </span>{" "}
          of 24 handed in
        </p>
      </div>
    </div>
  );
}
