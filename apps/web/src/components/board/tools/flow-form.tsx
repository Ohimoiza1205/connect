"use client";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { flowOf, placeFlow, type Flow } from "@/lib/board/flowchart";
import { drawFromText } from "./large";
import { boundsOf, madeOf, type Made, type Skeleton, type Skeletons } from "./scene";
import { NOTE_COLORS } from "./templates";

const EXAMPLE = `Read the question
Do you know the formula?
  Yes: Write it down
  No: Draw a picture
Put in the numbers
Check the units`;

const BLUE = "#1d5bd6";
const LINE = "#5b616c";

function planOf(flow: Flow, text: string) {
  const { steps, links } = placeFlow(flow);
  const plan = (dx: number, dy: number, id: string): Skeletons => {
    const data = { customData: { made: { kind: "flow", text, id } }, groupIds: [id] };
    const last = new Set(links.map((l) => l.from));
    return [
      ...steps.map((s, i): Skeleton => {
        const start = i === 0;
        return {
          type: s.ask ? "diamond" : "rectangle",
          id: `${id}-${i}`,
          x: s.x + dx,
          y: s.y + dy,
          width: s.width,
          height: s.height,
          roughness: 0,
          strokeColor: "transparent",
          backgroundColor: start
            ? BLUE
            : s.ask
              ? NOTE_COLORS.Yellow
              : last.has(i)
                ? "#dfe9fc"
                : NOTE_COLORS.Green,
          fillStyle: "solid",
          roundness: { type: s.ask ? 2 : 3 },
          label: {
            text: s.text,
            fontSize: 18,
            fontFamily: 6,
            strokeColor: start ? "#ffffff" : "#1e1e1e",
            groupIds: [id],
          },
          ...data,
        } as Skeleton;
      }),
      ...links.map((l): Skeleton => {
        const [x, y] = l.points[0]!;
        return {
          type: "arrow",
          x: x + dx,
          y: y + dy,
          points: l.points.map(([px, py]) => [px - x, py - y]),
          roughness: 0,
          roundness: null,
          strokeColor: LINE,
          strokeWidth: 2,
          endArrowhead: "triangle",
          ...data,
        } as unknown as Skeleton;
      }),
      ...links.flatMap((l): Skeletons =>
        l.label
          ? [
              {
                type: "text",
                x: l.at[0] + dx,
                y: l.at[1] + dy - 10,
                text: l.label,
                textAlign: "center",
                fontSize: 16,
                fontFamily: 6,
                strokeColor: LINE,
                ...data,
              } as Skeleton,
            ]
          : [],
      ),
    ];
  };
  const box = boundsOf([
    ...steps,
    ...links.flatMap((l) => l.points.map(([x, y]) => ({ x, y, width: 0, height: 0 }))),
  ]);
  return { plan, box, steps, links };
}

export function FlowForm({
  api,
  close,
  from,
}: {
  api: ExcalidrawImperativeAPI;
  close: () => void;
  from: ExcalidrawElement | null;
}) {
  const before = madeOf(from ?? undefined) as Extract<Made, { kind: "flow" }> | undefined;
  const [text, setText] = useState(before?.text ?? "");
  const shown = text.trim() ? text : EXAMPLE;
  const drawn = useMemo(() => {
    const flow = flowOf(shown);
    return flow ? planOf(flow, shown) : null;
  }, [shown]);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!drawn || !text.trim()) return;
        void drawFromText(api, "flow", drawn.box, before, drawn.plan);
        close();
      }}
    >
      {drawn ? <Preview {...drawn} example={!text.trim()} /> : null}
      <textarea
        data-first
        aria-label="Steps"
        aria-describedby="flow-help"
        rows={7}
        value={text}
        maxLength={4000}
        placeholder={EXAMPLE}
        onChange={(e) => setText(e.target.value)}
        className="w-full rounded-md border border-border-strong bg-raised px-3 py-2 text-base"
      />
      <p id="flow-help" className="text-sm text-text-2">
        One step on each line. Answers go under their question.
      </p>
      <Button type="submit" className="w-full" disabled={!drawn || !text.trim()}>
        {from ? "Change" : "Add"}
      </Button>
    </form>
  );
}

/** What it is going to be, small: the shapes, and the words where they can be read. */
function Preview({ box, steps, links, example }: ReturnType<typeof planOf> & { example: boolean }) {
  const pad = 14;
  const view = [box.x - pad, box.y - pad, box.width + 2 * pad, box.height + 2 * pad];
  return (
    <svg
      viewBox={view.join(" ")}
      aria-hidden="true"
      data-flow-preview
      className={`mx-auto h-56 w-full rounded-lg bg-white ${example ? "opacity-45" : ""}`}
    >
      {links.map((l, i) => {
        const [x, y] = l.points.at(-1)!;
        const [px, py] = l.points.at(-2)!;
        const down = y > py && Math.abs(x - px) < 3;
        return (
          <g key={i} stroke={LINE} fill="none" strokeWidth={2.5}>
            <polyline points={l.points.join(" ")} />
            <path
              d={
                down
                  ? `M${x - 6} ${y - 9}L${x} ${y}L${x + 6} ${y - 9}`
                  : `M${x + 9} ${y - 6}L${x} ${y}L${x + 9} ${y + 6}`
              }
            />
            {l.label ? (
              <text
                x={l.at[0]}
                y={l.at[1] + 5}
                fontSize={17}
                fill={LINE}
                stroke="none"
                textAnchor="middle"
              >
                {l.label}
              </text>
            ) : null}
          </g>
        );
      })}
      {steps.map((s, i) => (
        <g key={i}>
          {s.ask ? (
            <path
              d={`M${s.x + s.width / 2} ${s.y}l${s.width / 2} ${s.height / 2}l${-s.width / 2} ${s.height / 2}l${-s.width / 2} ${-s.height / 2}z`}
              fill={NOTE_COLORS.Yellow}
            />
          ) : (
            <rect
              x={s.x}
              y={s.y}
              width={s.width}
              height={s.height}
              rx={10}
              fill={
                i === 0 ? BLUE : links.some((l) => l.from === i) ? "#dfe9fc" : NOTE_COLORS.Green
              }
            />
          )}
          <foreignObject
            x={s.ask ? s.x + s.width * 0.2 : s.x + 8}
            y={s.y}
            width={s.ask ? s.width * 0.6 : s.width - 16}
            height={s.height}
          >
            <div
              className="grid h-full place-items-center text-center text-[17px] leading-tight"
              style={{ color: i === 0 ? "#fff" : "#1e1e1e" }}
            >
              {s.text}
            </div>
          </foreignObject>
        </g>
      ))}
    </svg>
  );
}
