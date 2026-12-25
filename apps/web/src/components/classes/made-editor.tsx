"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TextInput } from "@/components/auth/parts";
import { AppIcon } from "@/components/app/icons";
import { PracticePicker } from "@/components/board/practice-picker";
import { Button } from "@/components/ui/button";
import { quizQuestion } from "@/lib/board/exercises";
import { KEPT, type Values } from "@/lib/keep-form";
import {
  QUESTION_KINDS,
  QUIZ_LIMITS,
  fullMarks,
  numberFrom,
  type Question,
  type QuestionKind,
  type Quiz,
} from "@/lib/quiz";
import { RUBRIC_LIMITS, rubricPoints, type Rubric } from "@/lib/rubric";

export type Made = "points" | "rubric" | "quiz";

const area =
  "w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";
const link = "min-h-11 font-medium text-accent hover:underline disabled:text-muted";
const pick =
  "h-12 rounded-lg border border-border-strong bg-raised px-3 outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

const newId = () => crypto.randomUUID().slice(0, 8);
const newQuestion = (kind: QuestionKind = "choice"): Question => ({
  id: newId(),
  kind,
  text: "",
  points: 1,
  options: ["", "", ""],
  right: [],
  words: [""],
  number: null,
  within: 0,
});
const newRow = (): Rubric[number] => ({
  id: newId(),
  title: "",
  levels: [
    { name: "Very good", points: 4 },
    { name: "Good", points: 3 },
    { name: "Getting there", points: 2 },
    { name: "Not yet", points: 0 },
  ],
});

const WAYS: [Made, string][] = [
  ["points", "One grade"],
  ["rubric", "Grading table"],
  ["quiz", "Self-grading quiz"],
];

/** How work is graded (D-083): one number, a table of what counts, or questions that mark themselves. */
export function MadeEditor({
  made: first = "points",
  quiz: firstQuiz,
  rubric: firstRubric,
  children,
}: {
  made?: Made;
  quiz?: Quiz | null;
  rubric?: Rubric | null;
  /** The field for the points, for one grade. */
  children: ReactNode;
}) {
  const [made, setMade] = useState<Made>(first);
  const [quiz, setQuiz] = useState<Quiz>(
    firstQuiz ?? { questions: [], show: "now", shuffle: false },
  );
  const [rubric, setRubric] = useState<Rubric>(firstRubric ?? []);
  const box = useRef<HTMLFieldSetElement>(null);
  const start = useRef(true);
  const choose = (next: Made) => {
    setMade(next);
    if (next === "quiz" && quiz.questions.length === 0)
      setQuiz((q) => ({ ...q, questions: [newQuestion()] }));
    if (next === "rubric" && rubric.length === 0) setRubric([newRow()]);
  };
  // What is kept through a reload is read from the hidden fields, once they hold the change.
  useEffect(() => {
    if (start.current) {
      start.current = false;
      return;
    }
    box.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [made, quiz, rubric]);
  useEffect(() => {
    const form = box.current?.closest("form");
    const back = (e: Event) => {
      const kept = (e as CustomEvent<Values>).detail;
      const read = <T,>(key: string) => {
        try {
          return JSON.parse((kept[key] as string[] | undefined)?.[0] ?? "null") as T | null;
        } catch {
          return null;
        }
      };
      const was = (kept.made as string[] | undefined)?.[0];
      if (WAYS.some(([id]) => id === was)) setMade(was as Made);
      const q = read<Quiz>("quiz");
      if (q) setQuiz(q);
      const r = read<Rubric>("rubric");
      if (r) setRubric(r);
    };
    form?.addEventListener(KEPT, back);
    return () => form?.removeEventListener(KEPT, back);
  }, []);
  return (
    <fieldset ref={box} data-keep-lists="made quiz rubric" className="space-y-4">
      <legend className="mb-1.5 text-[0.9375rem] font-medium">How it is graded</legend>
      <input type="hidden" name="made" value={made} />
      <input type="hidden" name="quiz" value={JSON.stringify(quiz)} />
      <input type="hidden" name="rubric" value={JSON.stringify(rubric)} />
      <div className="flex flex-wrap gap-2">
        {WAYS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={made === id}
            onClick={() => choose(id)}
            className={`min-h-11 rounded-full border px-4 font-medium ${made === id ? "border-accent bg-accent-subtle text-accent" : "border-border-strong bg-raised hover:bg-surface"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {made === "points" ? children : null}
      {made === "quiz" ? <QuizEditor quiz={quiz} onChange={setQuiz} /> : null}
      {made === "rubric" ? <RubricEditor rubric={rubric} onChange={setRubric} /> : null}
    </fieldset>
  );
}

function PointsBox({
  value,
  label,
  onChange,
}: {
  value: number;
  label: string;
  onChange: (n: number) => void;
}) {
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      value={String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0))}
      className="h-12 w-16 rounded-lg border border-border-strong bg-raised text-center tabular-nums outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
    />
  );
}

function QuizEditor({ quiz, onChange }: { quiz: Quiz; onChange: (q: Quiz) => void }) {
  const set = (questions: Question[]) => onChange({ ...quiz, questions });
  const all = quiz.questions;
  const [picking, setPicking] = useState(false);
  /** A question that nobody wrote anything in yet makes room. */
  const begun = all.filter((q) => q.text.trim() || q.options.some((o) => o.trim()));
  return (
    <div className="space-y-5">
      <ol className="space-y-5">
        {all.map((q, i) => (
          <li key={q.id}>
            <QuestionEditor
              q={q}
              n={i + 1}
              onChange={(next) => set(all.map((x) => (x.id === q.id ? next : x)))}
              onUp={
                i > 0
                  ? () => set([...all.slice(0, i - 1), q, all[i - 1]!, ...all.slice(i + 1)])
                  : null
              }
              onCopy={
                all.length < QUIZ_LIMITS.questions
                  ? () => set([...all.slice(0, i + 1), { ...q, id: newId() }, ...all.slice(i + 1)])
                  : null
              }
              onRemove={() => set(all.filter((x) => x.id !== q.id))}
            />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={all.length >= QUIZ_LIMITS.questions}
          onClick={() => set([...all, newQuestion(all.at(-1)?.kind)])}
        >
          Add a question
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          aria-expanded={picking}
          disabled={begun.length >= QUIZ_LIMITS.questions}
          onClick={() => setPicking((p) => !p)}
        >
          Math and physics questions
        </Button>
        <p className="text-text-2 tabular-nums">
          {fullMarks(quiz)} {fullMarks(quiz) === 1 ? "point" : "points"} together
        </p>
      </div>
      {picking ? (
        <section
          aria-label="Math and physics questions"
          className="rounded-xl border border-border-subtle bg-raised p-4"
        >
          <PracticePicker
            add="Add to quiz"
            onAdd={(topic, list) => {
              const made = list.map((e): Question => {
                const q = quizQuestion(topic, e);
                return "number" in q
                  ? { ...newQuestion("number"), text: q.text, number: q.number }
                  : { ...newQuestion("short"), text: q.text, words: q.words };
              });
              set([...begun, ...made].slice(0, QUIZ_LIMITS.questions));
              setPicking(false);
            }}
          />
        </section>
      ) : null}
      <div className="space-y-1">
        <label className="flex min-h-11 items-center gap-2.5">
          <input
            type="checkbox"
            checked={quiz.show === "now"}
            onChange={(e) => onChange({ ...quiz, show: e.target.checked ? "now" : "returned" })}
            className="size-5 shrink-0 accent-accent"
          />
          Show the result as soon as it is turned in
        </label>
        <label className="flex min-h-11 items-center gap-2.5">
          <input
            type="checkbox"
            checked={quiz.shuffle}
            onChange={(e) => onChange({ ...quiz, shuffle: e.target.checked })}
            className="size-5 shrink-0 accent-accent"
          />
          Mix the order of the choices for each student
        </label>
      </div>
    </div>
  );
}

function QuestionEditor({
  q,
  n,
  onChange,
  onUp,
  onCopy,
  onRemove,
}: {
  q: Question;
  n: number;
  onChange: (q: Question) => void;
  onUp: (() => void) | null;
  onCopy: (() => void) | null;
  onRemove: () => void;
}) {
  const set = (part: Partial<Question>) => onChange({ ...q, ...part });
  const several = q.kind === "choices";
  return (
    <div
      role="group"
      aria-label={`Question ${n}`}
      className="space-y-3 rounded-xl border border-border-subtle bg-raised p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Question {n}</span>
        <select
          aria-label={`Kind of question ${n}`}
          value={q.kind}
          onChange={(e) => {
            const kind = e.target.value as QuestionKind;
            set({ kind, right: kind === "choice" ? q.right.slice(0, 1) : q.right });
          }}
          className={`${pick} ml-auto max-w-full`}
        >
          {Object.entries(QUESTION_KINDS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <span className="flex items-center gap-2">
          <PointsBox
            value={q.points}
            label={`Worth of question ${n}`}
            onChange={(points) => set({ points })}
          />
          <span className="text-text-2">{q.points === 1 ? "point" : "points"}</span>
        </span>
      </div>
      <textarea
        aria-label={`Text of question ${n}`}
        placeholder="What do you want to ask?"
        rows={2}
        maxLength={QUIZ_LIMITS.text}
        value={q.text}
        onChange={(e) => set({ text: e.target.value })}
        className={`${area} field-sizing-content`}
      />
      {q.kind === "choice" || several ? (
        <div className="space-y-2">
          <p className="text-sm text-text-2">Mark the right answers.</p>
          {q.options.map((o, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <label className="grid size-11 shrink-0 place-items-center">
                <input
                  type={several ? "checkbox" : "radio"}
                  aria-label={`Choice ${i + 1} is right`}
                  checked={q.right.includes(i)}
                  onChange={() =>
                    set({
                      right: !several
                        ? [i]
                        : q.right.includes(i)
                          ? q.right.filter((x) => x !== i)
                          : [...q.right, i],
                    })
                  }
                  className="size-5 accent-accent"
                />
              </label>
              <TextInput
                aria-label={`Choice ${i + 1}`}
                maxLength={500}
                value={o}
                onChange={(e) =>
                  set({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })
                }
              />
              {q.options.length > 2 ? (
                <button
                  type="button"
                  aria-label={`Remove choice ${i + 1}`}
                  onClick={() =>
                    set({
                      options: q.options.filter((_, j) => j !== i),
                      right: q.right.flatMap((r) => (r === i ? [] : [r > i ? r - 1 : r])),
                    })
                  }
                  className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                >
                  <AppIcon name="close" size={18} />
                </button>
              ) : null}
            </div>
          ))}
          {q.options.length < QUIZ_LIMITS.options ? (
            <button
              type="button"
              onClick={() => set({ options: [...q.options, ""] })}
              className={link}
            >
              Add a choice
            </button>
          ) : null}
        </div>
      ) : q.kind === "short" ? (
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-sm text-text-2">
              Accepted answers, one per line. Capitals do not matter.
            </span>
            <textarea
              aria-label={`Right answers of question ${n}`}
              rows={2}
              value={q.words.join("\n")}
              onChange={(e) =>
                set({ words: e.target.value.split("\n").slice(0, QUIZ_LIMITS.words) })
              }
              className={`${area} field-sizing-content`}
            />
          </label>
        </div>
      ) : q.kind === "number" ? (
        <div className="flex flex-wrap items-center gap-3">
          <NumberBox label="Right number" value={q.number} onChange={(number) => set({ number })} />
          <NumberBox
            label="Give or take"
            value={q.within}
            onChange={(within) => set({ within: Math.abs(within ?? 0) })}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-x-5">
        {onUp ? (
          <button type="button" onClick={onUp} className={link}>
            Move up
          </button>
        ) : null}
        {onCopy ? (
          <button type="button" onClick={onCopy} className={link}>
            Copy
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRemove}
          className="min-h-11 font-medium text-text-2 hover:text-danger"
        >
          Remove<span className="sr-only"> question {n}</span>
        </button>
      </div>
    </div>
  );
}

/** Keeps what is typed, such as "3," on the way to "3,5", and passes on the number it makes. */
function NumberBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  // Filled in from outside, after a reload.
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    if (numberFrom(text) !== value) setText(value === null ? "" : String(value));
  }
  const wrong = text.trim() !== "" && numberFrom(text) === null;
  return (
    <label className="flex items-center gap-2">
      {label}
      <input
        value={text}
        aria-invalid={wrong || undefined}
        onChange={(e) => {
          setText(e.target.value);
          const n = numberFrom(e.target.value);
          setLast(n);
          onChange(n);
        }}
        className="h-12 w-28 rounded-lg border border-border-strong bg-raised px-3 tabular-nums outline-none focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger"
      />
    </label>
  );
}

function RubricEditor({ rubric, onChange }: { rubric: Rubric; onChange: (r: Rubric) => void }) {
  const total = rubric.some((r) => r.levels.length > 0)
    ? rubricPoints(rubric.filter((r) => r.levels.length > 0))
    : 0;
  return (
    <div className="space-y-5">
      <ul className="space-y-5">
        {rubric.map((row, i) => {
          const set = (part: Partial<Rubric[number]>) =>
            onChange(rubric.map((x) => (x.id === row.id ? { ...x, ...part } : x)));
          return (
            <li
              key={row.id}
              className="space-y-3 rounded-xl border border-border-subtle bg-raised p-4"
            >
              <TextInput
                aria-label={`What row ${i + 1} is about`}
                placeholder="Criterion, such as spelling"
                maxLength={200}
                value={row.title}
                onChange={(e) => set({ title: e.target.value })}
              />
              {row.levels.map((l, j) => (
                <div key={j} className="flex items-center gap-2">
                  <PointsBox
                    value={l.points}
                    label={`Worth of level ${j + 1} in row ${i + 1}`}
                    onChange={(points) =>
                      set({ levels: row.levels.map((x, k) => (k === j ? { ...x, points } : x)) })
                    }
                  />
                  <TextInput
                    aria-label={`Level ${j + 1} in row ${i + 1}`}
                    maxLength={300}
                    value={l.name}
                    onChange={(e) =>
                      set({
                        levels: row.levels.map((x, k) =>
                          k === j ? { ...x, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  {row.levels.length > 2 ? (
                    <button
                      type="button"
                      aria-label={`Remove level ${j + 1} in row ${i + 1}`}
                      onClick={() => set({ levels: row.levels.filter((_, k) => k !== j) })}
                      className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                    >
                      <AppIcon name="close" size={18} />
                    </button>
                  ) : null}
                </div>
              ))}
              <div className="flex flex-wrap gap-x-5">
                {row.levels.length < RUBRIC_LIMITS.levels ? (
                  <button
                    type="button"
                    onClick={() => set({ levels: [...row.levels, { name: "", points: 0 }] })}
                    className={link}
                  >
                    Add a level
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onChange(rubric.filter((x) => x.id !== row.id))}
                  className="min-h-11 font-medium text-text-2 hover:text-danger"
                >
                  Remove<span className="sr-only"> row {i + 1}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={rubric.length >= RUBRIC_LIMITS.rows}
          onClick={() =>
            onChange([
              ...rubric,
              // The next row starts with the levels of the one before.
              rubric.length ? { ...rubric.at(-1)!, id: newId(), title: "" } : newRow(),
            ])
          }
        >
          Add a row
        </Button>
        <p className="text-text-2 tabular-nums">{total} points together</p>
      </div>
    </div>
  );
}
