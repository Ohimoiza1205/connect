"use client";

import { useEffect, useState } from "react";
import type { PassStroke } from "@/lib/pass-drawing";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { Drawing } from "./lesson/drawing";
import { BLANK, penPath, type Stroke } from "./lesson/drawing-model";
import { scenes } from "./lesson/scenes";

/** A drawing that somebody sent, drawing itself once in the order it was made. */
export function Replay({ strokes, name }: { strokes: PassStroke[]; name: string }) {
  const still = usePrefersReducedMotion();
  const [shown, setShown] = useState(0);
  const total = strokes.reduce((n, s) => n + s.points.length, 0);
  useEffect(() => {
    const length = Math.min(4200, Math.max(1100, total * 22));
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now + 500;
      const t = Math.min(1, Math.max(0, (now - start) / length));
      setShown(Math.ceil(t * total));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total]);

  const lines: Stroke[] = [];
  let left = still ? Infinity : shown;
  for (const [id, s] of strokes.entries()) {
    if (left <= 0) break;
    const points = s.points.slice(0, left);
    left -= s.points.length;
    lines.push({ id, points, d: penPath(points), by: "guest" });
  }
  const at = lines.at(-1)?.points.at(-1);
  return (
    <Drawing
      scene={scenes.family}
      plain
      label={`A drawing by ${name}`}
      slices={BLANK}
      strokes={lines}
      cursor={!still && at && shown < total ? { at, name, live: true } : undefined}
    />
  );
}
