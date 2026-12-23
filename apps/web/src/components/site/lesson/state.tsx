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
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import {
  BLANK,
  GUEST_DONE,
  GUEST_HALF,
  GUEST_START,
  SLICE_CENTRES,
  toggleSlice,
  type Point,
  type Slices,
  type Stroke,
} from "./drawing-model";
import { scenes, type Scene, type SceneId } from "./scenes";

/*
 * One drawing for the whole home page (D-044). It lives in memory only: it is never stored and
 * never leaves the browser. Every picture of the board on the page reads from here.
 */
export type Version = "blank" | "guest" | "now";
export type Tool = "shade" | "pen";

type Lesson = {
  scene: Scene;
  setScene: (id: SceneId) => void;
  slices: Slices;
  strokes: Stroke[];
  touched: boolean;
  cursor: Point;
  prompt: boolean;
  /** `from` is what the board showed, for boards that start from the finished sample. */
  shade: (i: number, from?: Slices) => void;
  draw: (d: string, from?: Slices) => void;
  clear: () => void;
  tool: Tool;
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

const MAX_STROKES = 300;
const RESTING: Point = { x: 96, y: 366 };

export function LessonProvider({ children }: { children: ReactNode }) {
  const reduced = usePrefersReducedMotion();
  const [sceneId, setScene] = useState<SceneId>("family");
  const [mine, setMine] = useState<Slices | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [turnedIn, setTurnedIn] = useState(false);
  const [tool, setTool] = useState<Tool>("shade");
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

  const guestPart = beat >= 2 ? GUEST_HALF : GUEST_START;
  const slices = mine ?? guestPart;
  const touched = mine !== null || strokes.length > 0;

  const shade = useCallback(
    (i: number, from?: Slices) => {
      setMine((m) => toggleSlice(m ?? from ?? guestPart, i));
      setTurnedIn(false);
    },
    [guestPart],
  );
  const draw = useCallback(
    (d: string, from?: Slices) => {
      setStrokes((s) => [...s.slice(-MAX_STROKES + 1), { id: (s[s.length - 1]?.id ?? 0) + 1, d }]);
      setMine((m) => m ?? from ?? guestPart);
      setTurnedIn(false);
    },
    [guestPart],
  );
  const clear = useCallback(() => {
    setVersion("now");
    setMine(BLANK);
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
    [sceneId, slices, strokes, touched, beat, shade, draw, clear, tool, version, turnedIn],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The drawing as later steps show it: the visitor's, or the finished sample if untouched. */
export function useFinishedDrawing(): { slices: Slices; strokes: Stroke[]; touched: boolean } {
  const { slices, strokes, touched } = useLesson();
  return { slices: touched ? slices : GUEST_DONE, strokes, touched };
}
