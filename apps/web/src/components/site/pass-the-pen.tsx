"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { decodePass, type Passed, type PassStroke } from "@/lib/pass-drawing";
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

export function PassThePen() {
  const reduced = usePrefersReducedMotion();
  /** Undefined until the link has been looked at, which only the browser can do. */
  const [got, setGot] = useState<Passed | "broken" | "none" | undefined>(undefined);
  const [scene, setScene] = useState<Passed["scene"]>("blank");
  const [slices, setSlices] = useState<Slices>(BLANK);
  const [strokes, setStrokes] = useState<PassStroke[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [sent, setSent] = useState<Sent | null>(null);
  /** How many points of the received lines are on the board while they are drawn again. */
  const [shown, setShown] = useState(Infinity);
  const [run, setRun] = useState(0);
  const replay = useRef(0);
  /** Goes up with every change, so a note about an older drawing is not shown. */
  const version = useRef(0);

  useEffect(() => {
    const read = () => {
      const code = window.location.hash.slice(1);
      const passed = code ? decodePass(code) : null;
      setGot(passed ?? (code ? "broken" : "none"));
      setScene(passed?.scene ?? "blank");
      setTool("pen");
      setSlices(passed?.slices ?? BLANK);
      setStrokes(passed?.strokes ?? []);
      setSent(null);
      setShown(Infinity);
      version.current++;
      setRun((n) => n + 1);
    };
    read();
    // Opening a second link in the same tab changes only the part after the #.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const passed = typeof got === "object" ? got : null;
  const total = passed ? passed.strokes.reduce((n, s) => n + s.points.length, 0) : 0;
  useEffect(() => {
    if (total === 0 || reduced) return;
    const length = Math.min(4200, Math.max(1100, total * 22));
    let start = 0;
    const tick = (now: number) => {
      start ||= now + 500;
      const t = (now - start) / length;
      setShown(t >= 1 ? Infinity : Math.max(0, Math.ceil(t * total)));
      if (t < 1) replay.current = requestAnimationFrame(tick);
    };
    replay.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(replay.current);
  }, [total, reduced, run]);

  const plain = scene === "blank";
  const received = passed?.strokes.length ?? 0;
  const added =
    strokes.length > received || slices.some((s, i) => s !== (passed?.slices ?? BLANK)[i]);
  const watching = shown !== Infinity && !reduced;
  const { lines, tip } = useMemo(() => {
    const out: Stroke[] = [];
    let left = watching ? shown : Infinity;
    let tip: Point | undefined;
    for (const [i, s] of strokes.entries()) {
      if (left <= 0) break;
      const points = s.points.slice(0, left);
      left -= s.points.length;
      tip = points[points.length - 1];
      out.push({
        id: i + 1,
        points,
        d: penPath(points),
        by: i < received ? "guest" : undefined,
      });
    }
    return { lines: out, tip };
  }, [strokes, received, shown, watching]);

  /** Drawing stops the replay: the pen is yours the moment you use it. */
  const change = () => {
    cancelAnimationFrame(replay.current);
    version.current++;
    setShown(Infinity);
    setSent(null);
  };

  const title =
    got === "broken"
      ? "This link is not whole."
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
      : passed
        ? "Green was already here. What you add is blue."
        : "Send it as a link. They watch it draw itself, add to it and pass it back.";

  return (
    <div className="keepsake">
      <div className="keepsake-text">
        <h1 className="site-h1" aria-live="polite">
          {title}
        </h1>
        {passed ? (
          <p className="sr-only">
            {plain
              ? `A page with ${received} pen ${received === 1 ? "line" : "lines"}.`
              : describeDrawing(scenes[scene].board, passed.slices, received)}
          </p>
        ) : null}
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
          {text}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {added ? (
            <button
              type="button"
              className="site-button site-button-lg max-sm:w-full"
              onClick={() => {
                const of = version.current;
                sendLink({ scene, slices, strokes }).then((s) => {
                  if (of === version.current) setSent(s);
                });
              }}
            >
              {passed ? "Pass it back" : "Send it to someone"}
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
        <div className="keepsake-board">
          {got === undefined ? null : (
            <Drawing
              scene={scenes[plain ? "family" : scene]}
              plain={plain}
              slices={slices}
              strokes={lines}
              drawHere={!added && !watching && total === 0}
              cursor={watching && tip ? { at: tip, name: "Them", live: true } : undefined}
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
        </div>
      </div>
    </div>
  );
}
