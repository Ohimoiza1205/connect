"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { decodePass, type Passed, type PassStroke } from "@/lib/pass-drawing";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { Drawing } from "./lesson/drawing";
import {
  BLANK,
  describeDrawing,
  penPath,
  type Point,
  type Slices,
  type Stroke,
} from "./lesson/drawing-model";
import { scenes } from "./lesson/scenes";
import { sendLink, type Sent } from "./send-link";
import { SentNote } from "./sent-note";

/*
 * The page a passed drawing opens on (D-044). The other person's lines draw themselves again in
 * the order they were made, then the pen is yours. Everything stays in this page and the link.
 */

type Tool = "shade" | "pen";
/** More than fits in a link, so the page can say so instead of ignoring a line. */
const MAX_LINES = 300;
/** How long a finished picture stays before the page goes on. */
const HOLD_MS = 900;
const FOLDED_MS = 3000;
/** As long as the flap takes in site.css. */
const UNFOLD_MS = 800;
/** Holding Enter presses a button again and again. */
const once = (e: KeyboardEvent) => {
  if (e.repeat) e.preventDefault();
};

const arc = (cx: number, cy: number, r: number, from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    // A hand never closes a circle exactly.
    const wobble = r + 2.5 * Math.sin(a * 3) + i * 0.08;
    return { x: cx + wobble * Math.cos(a), y: cy + wobble * Math.sin(a) };
  });
/** An empty page first shows what can be done with it: a smile that draws itself, and goes. */
const SMILE: PassStroke[] = [
  { points: arc(290, 220, 112, -95, 272, 40) },
  { points: [0, 1, 2, 3].map((i) => ({ x: 252 + i * 0.6, y: 180 + i * 7 })) },
  { points: [0, 1, 2, 3].map((i) => ({ x: 326 + i * 0.6, y: 178 + i * 7 })) },
  { points: arc(290, 222, 62, 158, 24, 16) },
];

export function PassThePen() {
  const reduced = usePrefersReducedMotion();
  /** Undefined until the link has been looked at, which only the browser can do. */
  const [got, setGot] = useState<Passed | "broken" | "none" | undefined>(undefined);
  const [scene, setScene] = useState<Exclude<Passed["scene"], "folded">>("blank");
  const [slices, setSlices] = useState<Slices>(BLANK);
  const [strokes, setStrokes] = useState<PassStroke[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [sent, setSent] = useState<Sent | null>(null);
  /** How many points of the received lines are on the board while they are drawn again. */
  const [shown, setShown] = useState(Infinity);
  const [run, setRun] = useState(0);
  /** You draw the top, they draw the rest without seeing it. */
  const [fold, setFold] = useState(false);
  /** The top of a folded page, until the reader opens it. */
  const [covered, setCovered] = useState(false);
  /** Something of our own is playing: the smile, or your drawing the way they will see it. */
  const [demo, setDemo] = useState<"smile" | "preview" | null>(null);
  const replay = useRef(0);
  const opened = useRef(0);
  /** Goes up with every change, so a note about an older drawing is not shown. */
  const version = useRef(0);

  useEffect(() => {
    const router: unknown = window.history.state;
    const read = () => {
      // A link opened in this tab changes only the hash, and the browser makes that entry itself.
      // Without the router's note in it, Back would later show the address but not the page.
      if (!window.history.state) window.history.replaceState(router, "", window.location.href);
      const code = window.location.hash.slice(1);
      const passed = code ? decodePass(code) : null;
      setGot(passed ?? (code ? "broken" : "none"));
      setScene(!passed || passed.scene === "folded" ? "blank" : passed.scene);
      setCovered(passed?.scene === "folded");
      setFold(false);
      setTool("pen");
      setSlices(passed?.slices ?? BLANK);
      setStrokes(passed?.strokes ?? []);
      setSent(null);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setDemo(code || still ? null : "smile");
      setShown(code || still ? Infinity : 0);
      version.current++;
      setRun((n) => n + 1);
    };
    read();
    // Opening a second link in the same tab changes only the part after the #.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const passed = typeof got === "object" ? got : null;
  const folded = passed?.scene === "folded";
  const showsFold = demo === "preview" && fold;
  const playing = demo === "smile" ? SMILE : demo ? strokes : folded ? [] : (passed?.strokes ?? []);
  const total = playing.reduce((n, s) => n + s.points.length, 0);
  useEffect(() => {
    if (total === 0 || reduced) return;
    if (showsFold) {
      const open = window.setTimeout(() => setDemo(null), FOLDED_MS);
      return () => window.clearTimeout(open);
    }
    const length = Math.min(4200, Math.max(1100, total * 22));
    let start = 0;
    let hold = 0;
    const tick = (now: number) => {
      start ||= now + 500;
      const t = (now - start) / length;
      if (t >= 1 && demo) {
        setShown(total);
        hold = window.setTimeout(() => {
          setShown(Infinity);
          setDemo(null);
        }, HOLD_MS);
      } else setShown(t >= 1 ? Infinity : Math.max(0, Math.ceil(t * total)));
      if (t < 1) replay.current = requestAnimationFrame(tick);
    };
    replay.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(replay.current);
      window.clearTimeout(hold);
    };
  }, [total, reduced, run, demo, showsFold]);

  const plain = scene === "blank";
  const received = passed?.strokes.length ?? 0;
  const added =
    strokes.length > received || slices.some((s, i) => s !== (passed?.slices ?? BLANK)[i]);
  const watching = shown !== Infinity && !reduced;
  const { lines, tip } = useMemo(() => {
    const out: Stroke[] = [];
    let left = watching ? shown : Infinity;
    let tip: Point | undefined;
    for (const [i, s] of (demo === "smile" ? SMILE : strokes).entries()) {
      if (left <= 0) break;
      const points = s.points.slice(0, left);
      left -= s.points.length;
      tip = points[points.length - 1];
      out.push({
        id: i + 1,
        points,
        d: penPath(points),
        // To the person who opens a link, everything in it is green.
        by: demo === "preview" || (!demo && i < received) ? "guest" : undefined,
      });
    }
    return { lines: out, tip };
  }, [strokes, received, shown, watching, demo]);

  /** Drawing stops the replay: the pen is yours the moment you use it. */
  const stop = () => {
    cancelAnimationFrame(replay.current);
    setShown(Infinity);
    setDemo(null);
  };
  const change = () => {
    stop();
    version.current++;
    setSent(null);
  };

  const title =
    got === "broken"
      ? "This link is not whole."
      : demo === "preview"
        ? "This is what they will see."
        : folded
          ? covered
            ? added
              ? "Now unfold it."
              : "Finish this drawing."
            : added
              ? "Look what you two made."
              : "Here is the whole drawing."
          : fold
            ? "You draw the top half."
            : passed
              ? watching
                ? "Someone drew this for you."
                : added
                  ? "Pass it back."
                  : "Your turn. Add something."
              : "Draw something for someone.";
  const text =
    got === "broken"
      ? "Part of it got lost on the way. Ask for it again, or draw something yourself."
      : folded
        ? covered
          ? "The top is folded away. Go on from the lines you can see, then unfold it."
          : added
            ? "Green was there, blue is yours. Send it back so they see it too."
            : "Add something of your own and send it back."
        : fold
          ? "Let a few lines cross the fold. They see only those ends, draw the rest and unfold it."
          : passed
            ? "Green was already here. What you add is blue."
            : "Send it as a link. They watch it draw itself, add to it and pass it back.";

  return (
    <div className="keepsake draw-page">
      <div className="keepsake-text">
        <h1 className="site-h1" aria-live="polite">
          {title}
        </h1>
        {passed ? (
          <p className="sr-only">
            {covered
              ? "The top half of this page is folded away."
              : plain
                ? `A page with ${received} pen ${received === 1 ? "line" : "lines"}.`
                : describeDrawing(scenes[scene].board, passed.slices, received)}
          </p>
        ) : null}
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
          {text}
        </p>
        <div className="draw-actions mt-8 flex flex-wrap gap-3 empty:hidden">
          {covered ? (
            <button
              type="button"
              className={cn(
                "site-button site-button-lg max-sm:w-full",
                !added && "site-button-quiet",
              )}
              onKeyDown={once}
              onClick={() => {
                opened.current = Date.now();
                setCovered(false);
              }}
            >
              {added ? "Unfold it" : "Just unfold it"}
            </button>
          ) : added ? (
            <button
              type="button"
              className="site-button site-button-lg max-sm:w-full"
              onKeyDown={once}
              onClick={() => {
                // The second half of a double press on "Unfold it" is not a wish to send.
                if (Date.now() - opened.current < UNFOLD_MS) return;
                const of = version.current;
                sendLink({ scene: fold ? "folded" : scene, slices, strokes }).then((s) => {
                  if (of !== version.current) return;
                  setSent(s);
                  if (reduced || (s.how !== "copied" && s.how !== "shared")) return;
                  setShown(fold ? Infinity : 0);
                  setDemo("preview");
                  setRun((n) => n + 1);
                });
              }}
            >
              {folded ? "Send it back" : passed ? "Pass it back" : "Send it to someone"}
            </button>
          ) : null}
          {passed && total > 0 && !reduced && !added ? (
            <button
              type="button"
              className="site-button site-button-lg site-button-quiet max-sm:w-full"
              onClick={() => {
                setShown(0);
                setRun((n) => n + 1);
              }}
            >
              Watch again
            </button>
          ) : null}
        </div>
        <SentNote
          sent={sent}
          full={
            <>
              This drawing is full, so it no longer fits in a link.{" "}
              <button
                type="button"
                className="site-link"
                onClick={() => {
                  window.history.pushState(null, "", "/draw");
                  window.dispatchEvent(new HashChangeEvent("hashchange"));
                }}
              >
                Start a new one
              </button>
            </>
          }
        />
        {passed ? (
          <p className="mt-2 max-w-md text-sm text-text-2">
            Anyone can make a link like this, and we cannot see it. If it upsets you, close it and
            tell someone you trust.
          </p>
        ) : null}
        <p className="mt-2 text-text-2">
          On a call you draw at the same time.{" "}
          <Link href="/" className="site-link">
            See Connect
          </Link>
        </p>
      </div>
      <div className="keepsake-frame">
        <div
          className="keepsake-board"
          onPointerDownCapture={watching || demo ? stop : undefined}
          onKeyDownCapture={watching || demo ? stop : undefined}
        >
          {got === undefined ? null : (
            <Drawing
              scene={scenes[plain ? "family" : scene]}
              plain={plain}
              slices={demo === "preview" ? (slices.map((s) => (s ? "guest" : s)) as never) : slices}
              strokes={lines}
              drawHere={!added && !watching && !demo && !fold && received === 0}
              cursor={
                watching && tip && demo !== "smile"
                  ? { at: tip, name: demo ? "You" : "Them", live: true }
                  : undefined
              }
              interactive={{
                tool,
                onSlice: (i) => {
                  setSlices((s) => s.map((q, k) => (k === i ? (q ? null : "you") : q)) as never);
                  change();
                },
                onStroke: (points) => {
                  setStrokes((s) => (s.length < MAX_LINES ? [...s, { points: [...points] }] : s));
                  change();
                },
              }}
            />
          )}
          {fold && !showsFold ? (
            <span aria-hidden="true" className="fold-line">
              fold
            </span>
          ) : null}
          {fold || folded ? (
            <span
              aria-hidden="true"
              className="fold-flap"
              data-on={covered || showsFold}
              data-mine={fold || undefined}
            />
          ) : null}
        </div>
        <div role="group" aria-label="Board tools" className="mt-2 flex gap-1">
          {plain ? null : (
            <>
              <button
                type="button"
                className="stage-tool"
                aria-pressed={tool === "pen"}
                onClick={() => setTool("pen")}
              >
                Pen
              </button>
              <button
                type="button"
                className="stage-tool"
                aria-pressed={tool === "shade"}
                onClick={() => setTool("shade")}
              >
                Shade
              </button>
            </>
          )}
          <button
            type="button"
            className="stage-tool"
            disabled={strokes.length <= received}
            onClick={() => {
              setStrokes(strokes.slice(0, -1));
              change();
            }}
          >
            Undo
          </button>
          {passed || got === undefined ? null : (
            <button
              type="button"
              className="stage-tool ml-auto"
              aria-pressed={fold}
              onClick={() => {
                change();
                setFold(!fold);
              }}
            >
              Fold it: they finish it
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
