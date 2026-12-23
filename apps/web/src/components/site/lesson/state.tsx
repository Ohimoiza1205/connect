"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { forgetDrawing, keptHere } from "@/lib/keep-drawing";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import {
  BLANK,
  GUEST_DONE,
  GUEST_HALF,
  GUEST_START,
  SLICE_CENTRES,
  applyEdits,
  penPath,
  shadedCount,
  type Edits,
  type Point,
  type Slices,
  type Stroke,
} from "./drawing-model";
import { scenes, type Scene, type SceneId } from "./scenes";

/*
 * One drawing for the whole home page (D-044). It lives in memory only,
 * unless the visitor chooses to keep it (keepsake.tsx). Every picture of the board on the page reads from here.
 */
export type Version = "blank" | "guest" | "now";
export type Tool = "shade" | "pen";

type Lesson = {
  scene: Scene;
  setScene: (id: SceneId) => void;
  slices: Slices;
  strokes: Stroke[];
  touched: boolean;
  /** The visitor completed the three quarters: the people in the call react. */
  done: boolean;
  cursor: Point;
  prompt: boolean;
  /** `from` is what the board showed, for boards that start from the finished sample. */
  shade: (i: number, from?: Slices) => void;
  draw: (points: readonly Point[], from?: Slices) => void;
  clear: () => void;
  /** Null until the visitor picks one: the call starts with Shade, the last board with Pen. */
  tool: Tool | null;
  setTool: (t: Tool) => void;
  version: Version;
  setVersion: (v: Version) => void;
  turnedIn: boolean;
  setTurnedIn: (v: boolean) => void;
};

const Context = createContext<Lesson | null>(null);

export function useLesson(): Lesson {
  const v = useContext(Context);
  if (!v) throw new Error("useLesson needs LessonProvider");
  return v;
}

const UNTOUCHED: { base: Slices | null; edits: Edits } = { base: null, edits: {} };
const MAX_STROKES = 300;
const RESTING: Point = { x: 96, y: 366 };

export function LessonProvider({ children }: { children: ReactNode }) {
  const reduced = usePrefersReducedMotion();
  const [sceneId, setScene] = useState<SceneId>("family");
  // What the visitor changed is kept apart from the other person's part, so shading early never
  // stops them half way. `base` replaces that part once the visitor clears the board.
  const [board, setBoard] = useState<{ base: Slices | null; edits: Edits }>(UNTOUCHED);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [turnedIn, setTurnedIn] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  const [version, setVersion] = useState<Version>("now");
  // The other person's part: they arrive, shade a second quarter, then wait for the visitor.
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const at = reduced ? [0, 0, 0] : [900, 1700, 2900];
    const timers = at.map((ms, i) =>
      window.setTimeout(() => setBeat((b) => Math.max(b, i + 1)), ms),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduced]);

  // Someone who chose to keep their drawing and came back finds it here again. Any change makes
  // the kept copy out of date, so it is forgotten and can be kept again.
  useEffect(() => {
    const kept = keptHere();
    if (!kept || !(kept.scene in scenes)) return;
    // Runs once after the first paint: storage cannot be read while rendering on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScene(kept.scene);
    setBoard({ base: kept.slices, edits: {} });
    setStrokes(
      kept.strokes.map((s, i) => {
        const points = s.map(([x, y]) => ({ x, y }));
        return { id: i + 1, points, d: penPath(points) };
      }),
    );
  }, []);

  const guestPart = beat >= 2 ? GUEST_HALF : GUEST_START;
  const slices = applyEdits(board.base ?? guestPart, board.edits);
  const touched = board !== UNTOUCHED || strokes.length > 0;
  const done = shadedCount(slices) === 3 && slices.includes("you");

  const shade = useCallback(
    (i: number, from?: Slices) => {
      forgetDrawing();
      setBoard((b) => {
        const base = b === UNTOUCHED && from ? from : b.base;
        const shaded = applyEdits(base ?? guestPart, b.edits)[i];
        return { base, edits: { ...b.edits, [i]: shaded ? null : "you" } };
      });
      setTurnedIn(false);
    },
    [guestPart],
  );
  const draw = useCallback((points: readonly Point[], from?: Slices) => {
    forgetDrawing();
    setStrokes((s) => [
      ...s.slice(-MAX_STROKES + 1),
      { id: (s[s.length - 1]?.id ?? 0) + 1, d: penPath(points), points },
    ]);
    if (from) setBoard((b) => (b === UNTOUCHED ? { base: from, edits: {} } : b));
    setTurnedIn(false);
  }, []);
  const clear = useCallback(() => {
    forgetDrawing();
    setVersion("now");
    setBoard({ base: BLANK, edits: {} });
    setStrokes([]);
    setTurnedIn(false);
  }, []);

  const value = useMemo<Lesson>(
    () => ({
      scene: scenes[sceneId],
      setScene,
      slices,
      strokes,
      touched,
      done,
      cursor: beat === 0 ? SLICE_CENTRES[3]! : beat < 3 ? SLICE_CENTRES[2]! : RESTING,
      prompt: beat >= 3 && !touched,
      shade,
      draw,
      clear,
      tool,
      setTool,
      version,
      setVersion,
      turnedIn,
      setTurnedIn,
    }),
    [sceneId, slices, strokes, touched, done, beat, shade, draw, clear, tool, version, turnedIn],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The drawing as later steps show it: the visitor's, or the finished sample if untouched. */
export function useFinishedDrawing(): { slices: Slices; strokes: Stroke[]; touched: boolean } {
  const { slices, strokes, touched } = useLesson();
  return { slices: touched ? slices : GUEST_DONE, strokes, touched };
}
