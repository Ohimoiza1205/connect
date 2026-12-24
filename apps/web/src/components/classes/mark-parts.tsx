"use client";
import { useRef, useState } from "react";
import { answerText, isRight, rightAnswer, type Answers, type Parts, type Quiz } from "@/lib/quiz";
import type { Rubric } from "@/lib/rubric";

/** Told to the grade beside the work when its parts add up to something else. */
export const SCORE = "connect:score";

/** Saves one part after the other, and passes the total on to the grade. */
function useParts(saveUrl: string, first: Parts) {
  const [parts, setParts] = useState(first);
  const [failed, setFailed] = useState(false);
  const queue = useRef(Promise.resolve());
  const put = (id: string, value: number | null) => {
    const before = parts[id];
    setParts((p) => {
      const next = { ...p };
      if (value === null) delete next[id];
      else next[id] = value;
      return next;
    });
    queue.current = queue.current.then(async () => {
      const res = await fetch(saveUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, value }),
      }).catch(() => null);
      setFailed(!res?.ok);
      if (!res?.ok) {
        setParts((p) => {
          const next = { ...p };
          if (before === undefined) delete next[id];
          else next[id] = before;
          return next;
        });
        return;
      }
      const { total } = (await res.json()) as { total: number | null };
      if (total !== null) window.dispatchEvent(new CustomEvent<number>(SCORE, { detail: total }));
    });
  };
  return { parts, put, failed };
}

const FAILED = "That was not saved. Check your connection and try again.";

/** The answers to a quiz, with the points for each: the machine's, until the teacher changes one. */
export function MarkQuiz({
  quiz,
  answers,
  parts: first,
  saveUrl,
  readOnly,
}: {
  quiz: Quiz;
  answers: Answers;
  parts: Parts;
  saveUrl: string;
  readOnly: boolean;
}) {
  const { parts, put, failed } = useParts(saveUrl, first);
  return (
    <div>
      <ol className="space-y-6" aria-label="Answers">
        {quiz.questions.map((q, i) => {
          const a = answers[q.id];
          const said = answerText(q, a);
          const right = isRight(q, a);
          return (
            <li key={q.id} className="flex flex-wrap items-start gap-x-5 gap-y-2">
              <div className="min-w-0 flex-1 basis-60">
                <p className="wrap-anywhere whitespace-pre-wrap text-text-2">
                  {i + 1}. {q.text}
                </p>
                <p
                  className={`mt-1 text-[1.0625rem] wrap-anywhere whitespace-pre-wrap ${said ? "" : "text-text-2"}`}
                >
                  {said || "No answer"}
                </p>
                {right === false && rightAnswer(q) ? (
                  <p className="mt-1 text-sm text-text-2">Right answer: {rightAnswer(q)}</p>
                ) : null}
              </div>
              <PointsFor
                key={`${q.id} ${parts[q.id] ?? ""}`}
                n={i + 1}
                most={q.points}
                value={parts[q.id]}
                readOnly={readOnly}
                onSave={(v) => put(q.id, v)}
              />
            </li>
          );
        })}
      </ol>
      <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
        {failed ? FAILED : ""}
      </p>
    </div>
  );
}

function PointsFor({
  n,
  most,
  value,
  readOnly,
  onSave,
}: {
  n: number;
  most: number;
  value: number | undefined;
  readOnly: boolean;
  onSave: (v: number | null) => void;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const clean = text.trim().replace(",", ".");
  const fits = clean === "" || (/^\d{1,3}(\.\d)?$/.test(clean) && Number(clean) <= most);
  const tone =
    value === undefined
      ? "border-accent"
      : value === most
        ? "text-success"
        : "border-border-strong";
  return (
    <div className="flex items-center gap-2">
      <input
        inputMode="decimal"
        aria-label={`Marks for question ${n}, out of ${most}`}
        value={text}
        readOnly={readOnly}
        aria-invalid={!fits || undefined}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const next = clean === "" ? null : Number(clean);
          if (fits && next !== (value ?? null)) onSave(next);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`h-12 w-16 rounded-lg border bg-raised text-center font-semibold tabular-nums outline-none focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger ${tone}`}
      />
      <span className="text-text-2">of {most}</span>
    </div>
  );
}

/** One press for each row, and the grade adds itself up. */
export function MarkRubric({
  rubric,
  parts: first,
  saveUrl,
}: {
  rubric: Rubric;
  parts: Parts;
  saveUrl: string;
}) {
  const { parts, put, failed } = useParts(saveUrl, first);
  return (
    <div className="space-y-4">
      {rubric.map((row) => (
        <fieldset key={row.id}>
          <legend className="mb-1.5 font-medium wrap-anywhere">{row.title}</legend>
          <div className="space-y-1.5">
            {row.levels.map((l, i) => {
              const on = parts[row.id] === i;
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={on}
                  onClick={() => put(row.id, on ? null : i)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-1.5 text-left text-sm wrap-anywhere ${on ? "border-accent bg-accent-subtle font-medium text-accent" : "border-border-subtle hover:bg-surface"}`}
                >
                  <span className="w-6 shrink-0 text-center font-semibold tabular-nums">
                    {l.points}
                  </span>
                  {l.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <p role="alert" className="text-sm text-danger empty:hidden">
        {failed ? FAILED : ""}
      </p>
    </div>
  );
}
