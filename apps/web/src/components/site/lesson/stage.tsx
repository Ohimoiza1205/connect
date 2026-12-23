"use client";

import { useRef, useState, type ReactNode } from "react";
import { CallIcon } from "@/components/call/icons";
import { cn } from "@/lib/cn";
import { AutoVideo } from "../auto-video";
import { clips } from "../media";
import { PauseButton } from "../pause-button";
import { BoardTools, ToolButton } from "./board-tools";
import { Drawing } from "./drawing";
import { BLANK, GUEST_HALF, teacherNote } from "./drawing-model";
import { sceneOrder, scenes } from "./scenes";
import { useFinishedDrawing, useLesson, type Version } from "./state";

/*
 * The stage (D-044): one frame that shows the same drawing in a call, saved on its board,
 * attached to classwork and returned with a comment. On wide screens there is a single stage
 * that stays put and changes shape as the visitor scrolls (`wide`): the board element is never
 * replaced, it only moves and resizes, so the drawing visibly travels. On narrow screens each
 * step has its own simple stage (`stop` never changes), all reading the same drawing.
 */

export type Stop = 0 | 1 | 2 | 3;

const versions: { id: Version; label: string; detail: string }[] = [
  { id: "blank", label: "10:00", detail: "Blank board" },
  { id: "guest", label: "10:10", detail: "Half shaded" },
  { id: "now", label: "Now", detail: "As the call ended" },
];

function Part({
  on,
  className,
  children,
}: {
  /** Parts of other steps stay laid out on the wide stage, but hidden and out of reach. */
  on: boolean;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={className} data-on={on} inert={!on}>
      {children}
    </div>
  );
}

export function Stage({
  stop,
  wide,
  goTo,
}: {
  stop: Stop;
  wide?: boolean;
  goTo: (stop: Stop, wide: boolean) => void;
}) {
  const lesson = useLesson();
  const finished = useFinishedDrawing();
  const [drawing, setDrawing] = useState(false);
  const side = useRef<HTMLDivElement>(null);
  const { tool, version } = lesson;

  const inCall = stop === 0;
  // Classwork is always the maths homework, whatever the visitor was looking at before.
  const scene = stop >= 2 && lesson.scene.id === "team" ? scenes.family : lesson.scene;
  const shown = inCall
    ? lesson
    : stop === 1 && version === "blank"
      ? { slices: BLANK, strokes: [] }
      : stop === 1 && version === "guest"
        ? { slices: GUEST_HALF, strokes: [] }
        : finished;
  const renders = (...stops: Stop[]) => wide || stops.includes(stop);

  /** Turning in swaps the buttons, so keyboard focus follows to the one that replaced them. */
  function turnIn(value: boolean) {
    lesson.setTurnedIn(value);
    requestAnimationFrame(() => side.current?.querySelector("button")?.focus());
  }

  return (
    <div className="stage" data-stop={stop} data-wide={wide || undefined}>
      {renders(0) ? (
        <Part on={inCall} className="stage-title">
          <p className="truncate font-semibold">{lesson.scene.call}</p>
          <div role="group" aria-label="Who is in this sample call" className="stage-switch">
            {sceneOrder.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={lesson.scene.id === id}
                onClick={() => lesson.setScene(id)}
              >
                {scenes[id].tab}
              </button>
            ))}
          </div>
        </Part>
      ) : null}
      {renders(1) ? (
        <Part on={stop === 1} className="stage-title">
          <p className="truncate font-semibold">{lesson.scene.board}</p>
          <p className="shrink-0 text-muted">All changes saved</p>
        </Part>
      ) : null}
      {renders(2, 3) ? (
        <Part on={stop >= 2} className="stage-class">
          <p className="text-muted">Year 8 Maths, Classwork</p>
          <p className="mt-1 text-[1.375rem] font-semibold tracking-tight">Fractions homework</p>
          <p className="mt-0.5 text-muted">Due Friday, 5:00 PM</p>
        </Part>
      ) : null}

      {renders(0) ? (
        <Part on={inCall} className="stage-faces">
          {[0, 1, 2].map((seat) => (
            <div key={seat} className="stage-face">
              {/* Everyone's tile stays mounted, so changing the call is a cross-fade. */}
              {sceneOrder.map((id) => {
                const p = scenes[id].people[seat]!;
                const here = id === lesson.scene.id;
                return (
                  <div key={id} className="stage-seat" data-here={here} aria-hidden={!here}>
                    <AutoVideo clip={p} eager={id === "family"} still={!here || !inCall} />
                    <span className="stage-name">{scenes[id].short?.[seat] ?? p.name}</span>
                  </div>
                );
              })}
              {seat === 0 ? <span aria-hidden="true" className="stage-ring" /> : null}
            </div>
          ))}
          <div className="stage-face stage-you" data-drawing={drawing}>
            <CallIcon name="pen" size={22} />
            <span className="stage-name">You</span>
          </div>
        </Part>
      ) : null}

      <div className="stage-board">
        <Drawing
          scene={scene}
          slices={shown.slices}
          strokes={shown.strokes}
          compact={!wide && stop < 2}
          prompt={inCall && lesson.prompt && tool === "shade"}
          cursor={inCall ? { at: lesson.cursor, name: lesson.scene.guest } : undefined}
          interactive={
            inCall
              ? {
                  tool,
                  onSlice: lesson.shade,
                  onStroke: lesson.draw,
                  onPenDown: setDrawing,
                }
              : undefined
          }
        />
      </div>

      {renders(0) ? (
        <Part on={inCall} className="stage-bar">
          <BoardTools />
          <div className="flex gap-1">
            <PauseButton />
            <button type="button" className="stage-leave" onClick={() => goTo(1, Boolean(wide))}>
              <CallIcon name="end" size={18} />
              Leave
            </button>
          </div>
        </Part>
      ) : null}
      {renders(1) ? (
        <Part on={stop === 1} className="stage-bar">
          <div role="group" aria-label="Saved versions" className="flex gap-1">
            {versions.map((v) => (
              <ToolButton
                key={v.id}
                pressed={version === v.id}
                onClick={() => lesson.setVersion(v.id)}
              >
                {v.label}
                <span className="sr-only">, {v.detail}</span>
              </ToolButton>
            ))}
          </div>
          <button
            type="button"
            className="site-button site-button-small"
            onClick={() => {
              lesson.setVersion("now");
              goTo(2, Boolean(wide));
            }}
          >
            Use it as homework
          </button>
        </Part>
      ) : null}

      {renders(2) ? (
        <Part on={stop === 2} className="stage-side">
          <p className="font-semibold">Your work</p>
          <p role="status" className={cn("mt-1", lesson.turnedIn ? "text-success" : "text-text-2")}>
            {lesson.turnedIn ? "Turned in" : "Not turned in yet"}
          </p>
          <p className="mt-4 text-text-2">1 whiteboard attached</p>
          <div ref={side} className="mt-5 flex flex-wrap gap-2">
            {lesson.turnedIn ? (
              <>
                <button
                  type="button"
                  className="site-button"
                  onClick={() => goTo(3, Boolean(wide))}
                >
                  See what comes back
                </button>
                <button
                  type="button"
                  className="site-button site-button-quiet"
                  onClick={() => turnIn(false)}
                >
                  Unsubmit
                </button>
              </>
            ) : (
              <button type="button" className="site-button" onClick={() => turnIn(true)}>
                Turn in
              </button>
            )}
          </div>
        </Part>
      ) : null}
      {renders(3) ? (
        <Part on={stop === 3} className="stage-side">
          <p className="font-semibold">Your work</p>
          <p className="mt-1 text-success">Returned</p>
          <div className="mt-5 flex items-center gap-3">
            <span className="size-12 shrink-0 overflow-hidden rounded-full">
              <AutoVideo clip={clips.teacher} still />
            </span>
            <span className="font-medium">{clips.teacher.name}</span>
          </div>
          <p className="mt-4 text-[1.125rem] leading-relaxed">
            {teacherNote(finished.slices, finished.strokes.length)}
          </p>
        </Part>
      ) : null}
    </div>
  );
}
