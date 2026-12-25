"use client";
/**
 * The whiteboard of a lesson as it was at one moment (D-096). Excalidraw only shows it here:
 * nothing on it can be changed, and nothing goes to the sync server.
 */
import { CaptureUpdateAction, Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";
import { elementUnder } from "@/lib/replay/hit";
import type { Box, ReplayElement, Timeline } from "@/lib/replay/timeline";
import { hearLetters } from "../board/letters";
import { PAPERS, type Paper } from "../board/tools/live";
import { PaperSheet } from "../board/tools/paper";

export type Drawing = {
  /** Shows this moment. `jump`: go there at once instead of gliding. */
  draw: (t: number, how: { follow: boolean; whole: boolean; jump?: boolean }) => void;
};

/** The part of the board everything on it fits in. */
function around(elements: readonly ReplayElement[]): Box | null {
  if (elements.length === 0) return null;
  const xs = elements.flatMap((e) => [e.x, e.x + e.width]);
  const ys = elements.flatMap((e) => [e.y, e.y + e.height]);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return [left, top, Math.max(...xs) - left || 1, Math.max(...ys) - top || 1];
}

const FAINT = 0.18;

export default function LessonCanvas({
  timeline,
  teacher,
  onReady,
  onLook,
  onPress,
}: {
  timeline: Timeline;
  teacher: string;
  onReady: (d: Drawing) => void;
  /** This person moved the board themselves. */
  onLook: () => void;
  /** Something drawn was pressed: its id. */
  onPress: (id: string) => void;
}) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [paper, setPaper] = useState<Paper>("plain");
  const wrap = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const shown = useRef<ReplayElement[]>([]);
  const ready = useRef(onReady);
  useEffect(() => (api ? hearLetters(api) : undefined), [api]);
  useEffect(() => {
    ready.current = onReady;
  });

  useEffect(() => {
    if (!api) return;
    api.addFiles(timeline.files.map((f) => ({ ...f, created: 1 }) as unknown as BinaryFileData));
    let key = "";
    let faint = false;
    let pointed = { at: "", since: 0 };
    const end = timeline.end();
    const ghosts = new Map(
      end.map((e) => [
        e.id,
        { ...e, opacity: Math.round((Number(e.opacity ?? 100) || 100) * FAINT) },
      ]),
    );
    const everything = around(end);
    const draw: Drawing["draw"] = (t, { follow, whole, jump }) => {
      const next = whole === faint ? timeline.at(t, key) : timeline.at(t);
      if (next) {
        key = next.key;
        faint = whole;
        let elements = next.elements;
        if (whole) {
          const there = new Set(elements.map((e) => e.id));
          elements = [
            ...elements,
            ...end.flatMap((e) => (there.has(e.id) ? [] : ghosts.get(e.id)!)),
          ];
        }
        shown.current = elements;
        api.updateScene({
          elements: elements as unknown as ExcalidrawElement[],
          captureUpdate: CaptureUpdateAction.NEVER,
        });
        wrap.current?.setAttribute("data-elements", String(next.elements.length));
        const sheet = PAPERS.find((p) => p === next.paper) ?? "plain";
        setPaper(sheet);
      }
      const v = api.getAppState();
      const box = timeline.view(t) ?? everything;
      if (follow && box && v.width > 0) {
        const zoom = Math.max(0.1, Math.min(3, v.width / box[2], v.height / box[3]));
        const to = {
          zoom,
          scrollX: v.width / 2 / zoom - (box[0] + box[2] / 2),
          scrollY: v.height / 2 / zoom - (box[1] + box[3] / 2),
        };
        const far =
          Math.abs(to.scrollX - v.scrollX) * zoom + Math.abs(to.scrollY - v.scrollY) * zoom;
        const near = far < 0.5 && Math.abs(to.zoom / v.zoom.value - 1) < 0.002;
        if (!near) {
          const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
          const part = jump || still || far > v.width * 3 ? 1 : 0.18;
          const glide = (from: number, goal: number) => from + (goal - from) * part;
          api.updateScene({
            appState: {
              zoom: { value: glide(v.zoom.value, to.zoom) as never },
              scrollX: glide(v.scrollX, to.scrollX),
              scrollY: glide(v.scrollY, to.scrollY),
            },
            captureUpdate: CaptureUpdateAction.NEVER,
          });
        }
      }
      const p = timeline.pointer(t);
      const el = dot.current;
      if (!el) return;
      const at = String(p);
      if (at !== pointed.at) pointed = { at, since: t };
      // A pointer that has not moved for a while only covers what was written.
      const visible = p !== null && t - pointed.since < 4000 && t >= pointed.since;
      el.style.opacity = visible ? "1" : "0";
      if (!p) return;
      const now = api.getAppState();
      const x = (p[0] + now.scrollX) * now.zoom.value;
      const y = (p[1] + now.scrollY) * now.zoom.value;
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.dataset.laser = p[2] ? "1" : "";
    };
    ready.current({ draw });
  }, [api, timeline]);

  const down = useRef<{ x: number; y: number } | null>(null);
  const fingers = useRef(new Set<number>());
  return (
    <div
      ref={wrap}
      data-lesson-canvas
      className="lesson-canvas relative h-full w-full overflow-hidden"
      onWheelCapture={onLook}
      onPointerDownCapture={(e) => {
        fingers.current.add(e.pointerId);
        down.current = { x: e.clientX, y: e.clientY };
        if (fingers.current.size < 2) return;
        // Two fingers make the board larger. They do not press anything on it.
        down.current = null;
        onLook();
      }}
      onPointerMoveCapture={(e) => {
        const from = down.current;
        if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) {
          down.current = null;
          onLook();
        }
      }}
      onPointerCancelCapture={(e) => {
        fingers.current.delete(e.pointerId);
        down.current = null;
      }}
      onPointerLeave={(e) => void fingers.current.delete(e.pointerId)}
      onPointerUpCapture={(e) => {
        fingers.current.delete(e.pointerId);
        const from = down.current;
        down.current = null;
        if (!from || !api || !wrap.current) return;
        const v = api.getAppState();
        const place = wrap.current.getBoundingClientRect();
        const x = (e.clientX - place.left) / v.zoom.value - v.scrollX;
        const y = (e.clientY - place.top) / v.zoom.value - v.scrollY;
        const hit = elementUnder(shown.current, x, y, 10 / v.zoom.value);
        if (hit) onPress(hit.id);
      }}
    >
      {api ? <PaperSheet api={api} paper={paper} /> : null}
      <Excalidraw
        excalidrawAPI={setApi}
        viewModeEnabled
        zenModeEnabled
        langCode="en"
        theme="light"
        aiEnabled={false}
        validateEmbeddable={false}
        detectScroll={false}
        UIOptions={{ canvasActions: { toggleTheme: false, export: false, saveAsImage: false } }}
      />
      <div
        ref={dot}
        aria-hidden="true"
        className="lesson-pointer pointer-events-none absolute top-0 left-0 z-10 opacity-0 transition-opacity duration-200"
      >
        <span className="absolute -top-2 -left-2 size-4 rounded-full border-2 border-white bg-accent shadow" />
        <span className="absolute top-2 left-2 rounded-full bg-accent px-1.5 text-xs font-medium whitespace-nowrap text-white">
          {teacher}
        </span>
      </div>
    </div>
  );
}
