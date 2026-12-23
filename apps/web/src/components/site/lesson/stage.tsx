"use client";

import { useState } from "react";
import { CallIcon } from "@/components/call/icons";
import { cn } from "@/lib/cn";
import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AutoVideo } from "../auto-video";
import { clips } from "../media";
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
  { id: "guest", label: "10:10", detail: "Before you joined" },
  { id: "now", label: "Now", detail: "With your part" },
];

function ToolButton({
  pressed,
  onClick,
  children,
}: {
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className="stage-tool">
      {children}
    </button>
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
  const paused = useSitePaused();
  const reduced = usePrefersReducedMotion();
  const [tool, setTool] = useState<"shade" | "pen">("shade");
  const [drawing, setDrawing] = useState(false);
  const [version, setVersion] = useState<Version>("now");

  const inCall = stop === 0;
  // Classwork is always the maths homework, whatever the visitor was looking at before.
  const scene = stop >= 2 && lesson.scene.id === "team" ? scenes.family : lesson.scene;
  const shown = inCall
    ? { slices: lesson.slices, strokes: lesson.strokes }
    : stop === 1 && version === "blank"
      ? { slices: BLANK, strokes: [] }
      : stop === 1 && version === "guest"
        ? { slices: GUEST_HALF, strokes: [] }
        : { slices: finished.slices, strokes: finished.strokes };
  const handedIn = lesson.turnedIn || stop === 3;

  /** Parts that belong to another step: still laid out on the wide stage, but out of reach. */
  const part = (active: boolean) => ({ inert: !active, "data-on": active });
  const renders = (...stops: Stop[]) => wide || stops.includes(stop);

  return (
    <div className="stage" data-stop={stop} data-wide={wide || undefined} data-paused={paused}>
      {renders(0) ? (
        <div className="stage-title" {...part(inCall)}>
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
        </div>
      ) : null}
      {renders(1) ? (
        <div className="stage-title" {...part(stop === 1)}>
          <p className="truncate font-semibold">{lesson.scene.board}</p>
          <p className="text-muted">All changes saved</p>
        </div>
      ) : null}
      {renders(2, 3) ? (
        <div className="stage-class" {...part(stop >= 2)}>
          <p className="text-muted">Year 8 Maths, Classwork</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">Fractions homework</p>
          <p className="mt-0.5 text-muted">Due Friday, 5:00 PM</p>
        </div>
      ) : null}

      {renders(0) ? (
        <ul className="stage-faces" {...part(inCall)}>
          {lesson.scene.people.map((p, i) => (
            <li key={`${lesson.scene.id}-${p.id}`} className="stage-face connect-pop-in">
              <AutoVideo clip={p} eager still={!inCall} />
              <span className="stage-name">{p.name}</span>
              {i === 0 ? <span aria-hidden="true" className="stage-ring" /> : null}
            </li>
          ))}
          <li className="stage-face stage-you" data-drawing={drawing}>
            <CallIcon name="pen" size={22} />
            <span className="stage-name">You</span>
          </li>
        </ul>
      ) : null}

      <div className="stage-board" data-pen={inCall && tool === "pen"}>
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
        <div className="stage-bar" {...part(inCall)}>
          <div role="group" aria-label="Board tools" className="flex gap-1">
            <ToolButton pressed={tool === "shade"} onClick={() => setTool("shade")}>
              Shade
            </ToolButton>
            <ToolButton pressed={tool === "pen"} onClick={() => setTool("pen")}>
              Pen
            </ToolButton>
            <ToolButton onClick={lesson.clear}>Clear</ToolButton>
          </div>
          <div className="flex gap-1">
            {reduced ? null : (
              <ToolButton onClick={() => setSitePaused(!paused)}>
                {paused ? "Play video" : "Pause video"}
              </ToolButton>
            )}
            <button type="button" className="stage-leave" onClick={() => goTo(1, Boolean(wide))}>
              <CallIcon name="end" size={18} />
              Leave
            </button>
          </div>
        </div>
      ) : null}
      {renders(1) ? (
        <div className="stage-bar" {...part(stop === 1)}>
          <div role="group" aria-label="Saved versions" className="flex flex-wrap gap-1">
            {versions.map((v) => (
              <ToolButton key={v.id} pressed={version === v.id} onClick={() => setVersion(v.id)}>
                {v.label}
                <span className="sr-only">, {v.detail}</span>
              </ToolButton>
            ))}
          </div>
          <p className="text-muted">
            {version === "now" && !finished.touched
              ? "As the call ended"
              : versions.find((v) => v.id === version)!.detail}
          </p>
        </div>
      ) : null}

      {renders(2) ? (
        <div className="stage-side" {...part(stop === 2)}>
          <p className="font-semibold">Your work</p>
          <p className={cn("mt-1", handedIn ? "text-success" : "text-muted")}>
            {handedIn ? "Turned in" : "Not turned in yet"}
          </p>
          <p className="mt-5">1 whiteboard attached</p>
          {lesson.turnedIn ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="site-button" onClick={() => goTo(3, Boolean(wide))}>
                See what comes back
              </button>
              <button
                type="button"
                className="site-button site-button-quiet"
                onClick={() => lesson.setTurnedIn(false)}
              >
                Unsubmit
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="site-button mt-5"
              onClick={() => lesson.setTurnedIn(true)}
            >
              Turn in
            </button>
          )}
        </div>
      ) : null}
      {renders(3) ? (
        <div className="stage-side" {...part(stop === 3)}>
          <p className="font-semibold">Your work</p>
          <p className="mt-1 text-success">Returned</p>
          <div className="mt-5 flex items-center gap-2.5">
            <span className="size-9 shrink-0 overflow-hidden rounded-full">
              <AutoVideo clip={clips.teacher} still />
            </span>
            <span className="font-medium">{clips.teacher.name}</span>
          </div>
          <p className="mt-3 text-[1.0625rem] leading-relaxed">
            {teacherNote(finished.slices, finished.strokes.length)}
          </p>
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {stop === 2 && lesson.turnedIn ? "Turned in." : ""}
      </p>
    </div>
  );
}
