import { useRef, useState, type KeyboardEvent } from "react";
import type { Point } from "./drawing-model";

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The pen by keyboard, on every board of the website: arrows move it, two together go
 * diagonally, Shift goes faster, and Space puts it down or lifts it. Spread `surface` on the
 * element that takes the keyboard, and draw `hand` where the pen is.
 */
export function usePenKeys(o: {
  start: Point;
  bounds: { left: number; right: number; top: number; bottom: number };
  step: number;
  /** A finger or mouse is drawing, so the keys wait. */
  busy: () => boolean;
  onLine: (points: readonly Point[]) => void;
  onLift: (points: readonly Point[]) => void;
}) {
  const [hand, setHand] = useState<{ at: Point; down: boolean } | null>(null);
  const line = useRef<Point[]>([]);
  const held = useRef(new Set<string>());

  function lift(leaving: boolean) {
    if (hand?.down) o.onLift(line.current);
    line.current = [];
    held.current.clear();
    setHand(leaving || !hand ? null : { at: hand.at, down: false });
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!hand || o.busy()) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (e.repeat) return;
      if (hand.down) return lift(false);
      line.current = [hand.at];
      o.onLine(line.current);
      setHand({ ...hand, down: true });
      return;
    }
    if (!(e.key in ARROWS) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    held.current.add(e.key);
    const step = e.shiftKey ? o.step * 3 : o.step;
    let { x, y } = hand.at;
    for (const key of held.current) {
      x += ARROWS[key]![0] * step;
      y += ARROWS[key]![1] * step;
    }
    const at = {
      x: Math.min(o.bounds.right, Math.max(o.bounds.left, x)),
      y: Math.min(o.bounds.bottom, Math.max(o.bounds.top, y)),
    };
    if (hand.down) {
      line.current.push(at);
      o.onLine(line.current);
    }
    setHand({ at, down: hand.down });
  }

  return {
    hand,
    surface: {
      role: "application",
      tabIndex: 0,
      "aria-label": `Pen, ${hand?.down ? "drawing" : "lifted"}. Arrow keys move it, Space puts it down or lifts it.`,
      onFocus: () => setHand({ at: o.start, down: false }),
      onBlur: () => lift(true),
      onKeyDown,
      onKeyUp: (e: KeyboardEvent) => void held.current.delete(e.key),
    },
  };
}
