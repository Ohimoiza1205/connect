"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  BOARD,
  CIRCLE_PATH,
  CROSS_PATHS,
  HATCH_PATHS,
  SLICE_CENTRES,
  SLICE_PATHS,
  describeDrawing,
  penPath,
  type Point,
  type Slices,
  type Stroke,
} from "./drawing-model";
import { usePenKeys } from "./use-pen-keys";
import type { Scene } from "./scenes";

const SLICE_NAMES = ["Top right", "Bottom right", "Bottom left", "Top left"];

type Interactive = {
  tool: "shade" | "pen";
  /** The pen only marks the place that is tapped, so a finger can still scroll the page. */
  tap?: boolean;
  onSlice: (i: number) => void;
  onStroke: (points: readonly Point[]) => void;
  onPenDown?: (down: boolean) => void;
};

/**
 * The drawing itself, as one SVG. `interactive` turns the quarters into buttons and lets the
 * pen draw; without it the whole drawing is a single described picture. `compact` crops the
 * sticky note away for narrow screens, so the handwriting stays readable.
 */
export function Drawing({
  scene,
  slices,
  strokes,
  interactive,
  cursor,
  prompt,
  drawHere,
  compact,
  plain,
  label,
}: {
  scene: Scene;
  slices: Slices;
  strokes: Stroke[];
  interactive?: Interactive;
  /** `live` follows a hand exactly, without easing. */
  cursor?: { at: Point; name: string; live?: boolean };
  prompt?: boolean;
  /** Invites the pen into the empty corner. */
  drawHere?: boolean;
  compact?: boolean;
  /** A blank page: no circle, no words. */
  plain?: boolean;
  /** Says what the picture is, when it is not a board of ours. */
  label?: string;
}) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const points = useRef<Point[]>([]);
  /** The one finger, pen or mouse that is drawing. A second finger is ignored. */
  const pointer = useRef<number | null>(null);
  const [live, setLive] = useState("");
  const pen = interactive?.tool === "pen";
  // On narrow boards the resting pointer would cover the prompt, so it waits higher up.
  const at = cursor && compact && cursor.at.y > 340 ? { x: 268, y: 100 } : cursor?.at;

  // At the right edge the name goes to the other side of the pointer, so it is never cut off.
  const tagWidth = (cursor?.name.length ?? 0) * 8.4 + 14;
  const tag = at && at.x + 13 + tagWidth > (compact ? 368 : 542) ? -tagWidth - 4 : 13;

  function toBoard(e: PointerEvent): Point | null {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    // Lines stop at the edge of the board, so nothing is drawn that nobody can see.
    const box = svg.current!.getBoundingClientRect();
    const x = Math.min(box.right - 2, Math.max(box.left + 2, e.clientX));
    const y = Math.min(box.bottom - 2, Math.max(box.top + 2, e.clientY));
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function down(e: PointerEvent<SVGRectElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const p = toBoard(e);
    if (!p) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    points.current = [p];
    setLive(penPath(points.current));
    interactive?.onPenDown?.(true);
  }
  function move(e: PointerEvent<SVGRectElement>) {
    if (pointer.current !== e.pointerId) return;
    if (e.buttons === 0) return up(e); // released somewhere we could not see
    const p = toBoard(e);
    const last = points.current[points.current.length - 1]!;
    if (!p || interactive?.tap || Math.hypot(p.x - last.x, p.y - last.y) < 2.5) return;
    points.current.push(p);
    setLive(penPath(points.current));
  }
  function up(e: PointerEvent) {
    if (pointer.current !== e.pointerId) return;
    interactive?.onStroke(points.current);
    reset();
  }
  /** The page scrolls under a tap: nothing was meant to be marked. */
  function cancel(e: PointerEvent) {
    if (!interactive?.tap) up(e);
    else if (pointer.current === e.pointerId) reset();
  }
  function reset() {
    pointer.current = null;
    points.current = [];
    setLive("");
    interactive?.onPenDown?.(false);
  }
  // Scrolling to another step can take the pen away in the middle of a line.
  useEffect(() => {
    if (!pen) {
      pointer.current = null;
      points.current = [];
    }
  }, [pen]);

  const keys = usePenKeys({
    start: { x: compact ? 200 : plain ? 290 : 440, y: plain ? 260 : 300 },
    bounds: { left: compact ? 32 : 38, right: compact ? 368 : 542, top: 18, bottom: 422 },
    step: 8,
    busy: () => pointer.current !== null,
    onLine: (line) => setLive(penPath(line)),
    onLift: (line) => {
      interactive?.onStroke(line);
      setLive("");
    },
  });

  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    interactive?.onSlice(i);
  }

  return (
    <svg
      ref={svg}
      viewBox={compact ? "28 14 344 412" : "34 14 512 412"}
      data-pen={(pen && !interactive?.tap) || undefined}
      className="drawing block size-full"
      {...(interactive
        ? { role: "group", "aria-label": plain ? "Blank page" : `Whiteboard: ${scene.board}` }
        : {
            role: "img",
            "aria-label": label ?? describeDrawing(scene.board, slices, strokes.length),
          })}
    >
      <defs>
        {SLICE_PATHS.map((d, i) => (
          <clipPath key={i} id={`${id}-s${i}`}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>

      {plain ? null : (
        <>
          <g aria-hidden="true">
            <text
              x={compact ? 48 : 62}
              y={62}
              className="drawing-hand"
              fontSize={compact ? 24 : 28}
            >
              {scene.board}
            </text>
            {compact ? null : (
              <g transform="rotate(2.5 446 130)">
                <rect x={372} y={84} width={148} height={92} rx={3} fill="#fff3bf" />
                <text className="drawing-hand" fontSize={18}>
                  {scene.note.map((line, i) => (
                    <tspan key={line} x={386} y={122 + i * 27}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            )}
          </g>

          {SLICE_PATHS.map((d, i) => {
            const who = slices[i];
            return (
              <g key={i} aria-hidden="true" className={who ? `ink-${who}` : undefined}>
                {who ? (
                  <>
                    <path d={d} className="ink-fill" />
                    <g clipPath={`url(#${id}-s${i})`}>
                      <path d={HATCH_PATHS[i]} pathLength={1} className="ink-hatch" />
                    </g>
                  </>
                ) : null}
              </g>
            );
          })}

          <g
            aria-hidden="true"
            fill="none"
            stroke="#14171c"
            strokeWidth={2.6}
            strokeLinecap="round"
          >
            <path d={CIRCLE_PATH} />
            {CROSS_PATHS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>

          {scene.labels ? (
            <g aria-hidden="true" className="drawing-hand drawing-label" fontSize={21}>
              {scene.labels.map((label, i) => (
                <text
                  key={label}
                  x={SLICE_CENTRES[i]!.x}
                  y={SLICE_CENTRES[i]!.y + 7}
                  textAnchor="middle"
                >
                  {label}
                </text>
              ))}
            </g>
          ) : null}

          {prompt ? (
            <g aria-hidden="true" className="drawing-prompt">
              {compact ? (
                <>
                  <text x={86} y={410} className="drawing-hand" fontSize={19}>
                    Your turn. Shade one more.
                  </text>
                  <path d="M340 394C348 368 332 344 304 328M306 342L303 327L318 328" />
                </>
              ) : (
                <>
                  <text className="drawing-hand" fontSize={20}>
                    <tspan x={378} y={300}>
                      Your turn.
                    </tspan>
                    <tspan x={378} y={328}>
                      Shade one more.
                    </tspan>
                  </text>
                  <path d="M376 304C356 312 336 312 312 304M322 296L310 303L320 313" />
                </>
              )}
            </g>
          ) : null}
        </>
      )}

      {drawHere && !live ? (
        <g aria-hidden="true" className="drawing-prompt">
          <g transform={plain ? "translate(-373 -264) scale(1.5)" : undefined}>
            <text x={392} y={318} className="drawing-hand" fontSize={24}>
              Draw here
            </text>
            <path d="M392 332C420 326 462 334 498 327" />
          </g>
        </g>
      ) : null}

      {interactive && !pen
        ? SLICE_PATHS.map((d, i) => (
            <path
              key={i}
              d={d}
              role="button"
              tabIndex={0}
              aria-pressed={Boolean(slices[i])}
              aria-label={`${scene.labels?.[i] ?? SLICE_NAMES[i]} quarter, shade`}
              className="slice-hit"
              onClick={() => interactive.onSlice(i)}
              onKeyDown={(e) => onKey(e, i)}
            />
          ))
        : null}

      <g aria-hidden="true" className="pen-ink">
        {strokes.map((s) => (
          <path key={s.id} d={s.d} className={s.by ? "pen-guest" : undefined} />
        ))}
        {pen && live ? <path d={live} /> : null}
      </g>
      {pen ? (
        <rect
          width={BOARD.width}
          height={BOARD.height}
          fill="transparent"
          className="pen-surface"
          {...keys.surface}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
        />
      ) : null}

      {pen && keys.hand ? (
        <circle
          aria-hidden="true"
          cx={keys.hand.at.x}
          cy={keys.hand.at.y}
          r={keys.hand.down ? 5 : 8}
          className="pen-hand"
          data-down={keys.hand.down || undefined}
        />
      ) : null}

      {cursor && at ? (
        <g
          aria-hidden="true"
          className="guest-cursor"
          data-live={cursor.live}
          style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
        >
          <path d="M0 0L5.2 16.5L8.6 9.6L15.8 7.2Z" />
          <rect x={tag} y={14} width={tagWidth} height={22} rx={5} />
          <text x={tag + 7} y={29.5} fontSize={13} fontWeight={600}>
            {cursor.name}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
