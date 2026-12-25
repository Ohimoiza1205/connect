"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { exercises, exerciseSlides, plainMath, TOPICS } from "@/lib/board/exercises";
import { addLesson } from "./lesson";

const COUNTS = [4, 8, 12];
/** The last choice comes back when the panel is opened again. */
let kept = { topic: "fractions", harder: false, count: 4 };

const select = "h-11 w-full rounded-md border border-border-strong bg-raised px-2 text-base";

/** Questions with new numbers every time, on slides, with the answers covered (D-095). */
export function Questions({ api, close }: { api: ExcalidrawImperativeAPI; close: () => void }) {
  const [choice, setChoice] = useState(kept);
  const topic = TOPICS.find((t) => t.id === choice.topic)!;
  const draw = (c: typeof kept) =>
    exercises(
      TOPICS.find((t) => t.id === c.topic)!,
      c.harder,
      c.count,
    );
  const [list, setList] = useState(() => draw(kept));
  const [failed, setFailed] = useState(false);
  const choose = (to: Partial<typeof kept>) => {
    kept = { ...choice, ...to };
    setChoice(kept);
    setList(draw(kept));
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        addLesson(api, exerciseSlides(topic, list)).then(close, () => setFailed(true));
      }}
    >
      <select
        data-first
        aria-label="Topic"
        value={choice.topic}
        onChange={(e) => choose({ topic: e.target.value })}
        className={select}
      >
        {(["Math", "Physics"] as const).map((s) => (
          <optgroup key={s} label={s}>
            {TOPICS.filter((t) => t.subject === s).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Level"
          value={choice.harder ? "harder" : "easier"}
          onChange={(e) => choose({ harder: e.target.value === "harder" })}
          className={select}
        >
          <option value="easier">Easier</option>
          <option value="harder">Harder</option>
        </select>
        <select
          aria-label="How many"
          value={choice.count}
          onChange={(e) => choose({ count: Number(e.target.value) })}
          className={select}
        >
          {COUNTS.map((n) => (
            <option key={n} value={n}>
              {n} questions
            </option>
          ))}
        </select>
      </div>
      <ol
        aria-label="Questions"
        className="divide-y divide-border-subtle border-y border-border-subtle"
      >
        {list.map((e, i) => (
          <li key={i} className="flex gap-2 py-2 text-sm">
            <span className="w-5 shrink-0 text-text-2 tabular-nums">{i + 1}.</span>
            <span className="flex-1">{e.math ? plainMath(e.math) : e.ask}</span>
            <span className="max-w-28 shrink-0 text-right font-medium text-accent">
              {plainMath(e.answer)}
            </span>
          </li>
        ))}
      </ol>
      <p role="alert" className="text-danger empty:hidden">
        {failed ? "Something went wrong. Check your connection and try again." : ""}
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={() => setList(draw(choice))}>
          New numbers
        </Button>
        <Button type="submit" className="ml-auto">
          Add to whiteboard
        </Button>
      </div>
    </form>
  );
}
