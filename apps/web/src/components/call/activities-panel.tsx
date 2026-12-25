"use client";
import { useState } from "react";
import type { ActivitiesView, PollView } from "@/server/activities/rules";
import { CallIcon } from "./icons";
import { PollAnswer, PollResults } from "./poll-parts";
import type { ActivityAction } from "./use-activities";

const field =
  "min-h-11 w-full rounded-md border border-[#667082] bg-[#0f1319] px-3 text-base text-white placeholder:text-[#9aa0a6]";
const plain = "min-h-11 rounded-md px-3 font-medium text-[#8ab4f8] hover:bg-white/10";
const filled =
  "min-h-11 rounded-full bg-accent px-4 font-medium text-on-accent disabled:opacity-50";
const outlined = "min-h-11 rounded-full border border-[#667082] px-3 font-medium hover:bg-white/10";

type Send = (a: ActivityAction) => Promise<boolean>;
const TABS = [
  ["polls", "Polls"],
  ["questions", "Questions"],
  ["timer", "Timer"],
] as const;
export type ActivityTab = (typeof TABS)[number][0];

/** Polls, questions with votes and the shared countdown (D-083). */
export function ActivitiesPanel({
  data,
  send,
  problem,
  isMod,
  tab,
  onTab,
}: {
  data: ActivitiesView | null;
  send: Send;
  problem: string | null;
  isMod: boolean;
  tab: ActivityTab;
  onTab: (t: ActivityTab) => void;
}) {
  const waiting = data?.questions.filter((q) => !q.answered).length ?? 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col text-[0.9375rem]">
      <div role="group" aria-label="Activities" className="mx-4 mb-3 flex gap-1">
        {TABS.filter(([id]) => isMod || id !== "timer").map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => onTab(id)}
            className={`min-h-11 flex-1 rounded-md px-2 font-medium ${tab === id ? "bg-[#2a4478] text-[#c6dafc]" : "text-[#b6bfcd] hover:bg-white/10"}`}
          >
            {label}
            {id === "questions" && waiting ? ` (${waiting})` : ""}
          </button>
        ))}
      </div>
      <p role="alert" className="mx-4 text-[#fdd663] empty:hidden">
        {problem}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {!data ? (
          <p className="text-[#b6bfcd]">One moment.</p>
        ) : tab === "polls" ? (
          <Polls polls={data.polls} send={send} isMod={isMod} />
        ) : tab === "questions" ? (
          <Questions questions={data.questions} send={send} isMod={isMod} />
        ) : (
          <TimerForm running={data.timer !== null} send={send} />
        )}
      </div>
    </div>
  );
}

/** Asked with one press. The words are the question a teacher would say aloud. */
const QUICK = [
  { question: "Is this clear?", options: ["Clear", "Almost", "I'm lost"] },
  { question: "Yes or no?", options: ["Yes", "No"] },
];

function Polls({ polls, send, isMod }: { polls: PollView[]; send: Send; isMod: boolean }) {
  const [making, setMaking] = useState(false);
  if (making) return <PollForm send={send} onDone={() => setMaking(false)} />;
  return (
    <div className="space-y-4">
      {isMod ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMaking(true)} className={filled}>
            New poll
          </button>
          {QUICK.map((q) => (
            <button
              key={q.question}
              type="button"
              onClick={() =>
                void send({
                  do: "poll",
                  ...q,
                  multiple: false,
                  anonymous: true,
                  correct: [],
                  open: true,
                })
              }
              className={outlined}
            >
              {q.question}
            </button>
          ))}
        </div>
      ) : null}
      {polls.length === 0 ? <p className="text-[#b6bfcd]">No polls yet.</p> : null}
      {polls.map((p) => (
        <section key={p.id} aria-label={p.question} className="rounded-lg bg-[#33373d] p-3">
          <h3 className="font-semibold wrap-anywhere">{p.question}</h3>
          <p className="mb-2 text-sm text-[#b6bfcd]">
            {p.state === "draft"
              ? "Not asked yet"
              : `${p.state === "open" ? "Open" : "Closed"}, ${p.answered} ${p.answered === 1 ? "answer" : "answers"}`}
            {p.quiz ? ", with a right answer" : ""}
            {isMod && !p.anonymous ? ", with names" : ""}
          </p>
          {p.state === "open" && !isMod ? (
            <PollAnswer poll={p} onAnswer={(choices) => send({ do: "vote", id: p.id, choices })} />
          ) : p.state !== "draft" ? (
            <PollResults poll={p} />
          ) : null}
          {isMod ? (
            <div className="mt-2 flex gap-1">
              {p.state === "draft" ? (
                <button
                  type="button"
                  onClick={() => void send({ do: "open", id: p.id })}
                  className={filled}
                >
                  Ask now
                </button>
              ) : p.state === "open" ? (
                <button
                  type="button"
                  onClick={() => void send({ do: "close", id: p.id })}
                  className={filled}
                >
                  Close and show results
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void send({ do: "delete", id: p.id })}
                className={plain}
              >
                Delete<span className="sr-only"> {p.question}</span>
              </button>
            </div>
          ) : null}
        </section>
      ))}
    </div>
  );
}

function PollForm({ send, onDone }: { send: Send; onDone: () => void }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [anonymous, setAnonymous] = useState(true);
  const [quiz, setQuiz] = useState(false);
  const [correct, setCorrect] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const filledIn = options.map((o, i) => ({ text: o.trim(), i })).filter((o) => o.text);
  const right = filledIn.flatMap((o, at) => (quiz && correct.includes(o.i) ? [at] : []));
  const ready =
    question.trim() !== "" &&
    filledIn.length >= 2 &&
    (!quiz || (right.length > 0 && (multiple || right.length === 1)));
  const save = async (open: boolean) => {
    setBusy(true);
    const ok = await send({
      do: "poll",
      question: question.trim(),
      options: filledIn.map((o) => o.text),
      multiple,
      anonymous,
      correct: right,
      open,
    });
    setBusy(false);
    if (ok) onDone();
  };
  const box = (label: string, on: boolean, set: (v: boolean) => void) => (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => set(e.target.checked)}
        className="size-5"
      />
      {label}
    </label>
  );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) void save(true);
      }}
    >
      <label className="block">
        <span className="mb-1 block font-medium">Question</span>
        <input
          value={question}
          maxLength={300}
          autoFocus
          onChange={(e) => setQuestion(e.target.value)}
          className={field}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">Answers</legend>
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            {quiz ? (
              <input
                type={multiple ? "checkbox" : "radio"}
                name="right"
                aria-label={`Answer ${i + 1} is right`}
                checked={correct.includes(i)}
                onChange={() =>
                  setCorrect((c) =>
                    !multiple ? [i] : c.includes(i) ? c.filter((x) => x !== i) : [...c, i],
                  )
                }
                className="size-5 shrink-0"
              />
            ) : null}
            <input
              value={o}
              maxLength={120}
              aria-label={`Answer ${i + 1}`}
              onChange={(e) =>
                setOptions((all) => all.map((x, j) => (j === i ? e.target.value : x)))
              }
              className={field}
            />
          </div>
        ))}
        {options.length < 10 ? (
          <button type="button" onClick={() => setOptions((o) => [...o, ""])} className={plain}>
            Add an answer
          </button>
        ) : null}
      </fieldset>
      <div>
        {box("It has a right answer", quiz, setQuiz)}
        {box("People can choose more than one", multiple, (v) => {
          setMultiple(v);
          if (!v) setCorrect((c) => c.slice(0, 1));
        })}
        {box("Hide who answered what", anonymous, setAnonymous)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!ready || busy} className={filled}>
          Ask now
        </button>
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => void save(false)}
          className={`${outlined} disabled:opacity-50`}
        >
          Save for later
        </button>
        <button type="button" onClick={onDone} className={plain}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Questions({
  questions,
  send,
  isMod,
}: {
  questions: ActivitiesView["questions"];
  send: Send;
  isMod: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <>
      <form
        className="mb-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const words = text.trim();
          if (!words) return;
          setText("");
          if (!(await send({ do: "ask", text: words }))) setText((now) => now || words);
        }}
      >
        <input
          value={text}
          maxLength={300}
          aria-label="Your question"
          placeholder="Ask a question"
          onChange={(e) => setText(e.target.value)}
          className={field}
        />
        <button type="submit" className={filled}>
          Ask
        </button>
      </form>
      {questions.length === 0 ? <p className="text-[#b6bfcd]">No questions yet.</p> : null}
      <ul className="space-y-3">
        {questions.map((q) => (
          <li key={q.id} className="flex gap-3">
            <button
              type="button"
              aria-pressed={q.voted}
              disabled={q.mine || q.answered}
              onClick={() => void send({ do: "up", id: q.id, on: !q.voted })}
              className={`flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-md border ${q.voted ? "border-[#8ab4f8] bg-[#2a4478] text-[#c6dafc]" : "border-[#667082] enabled:hover:bg-white/10"} disabled:border-transparent`}
            >
              <CallIcon name="up" size={18} />
              <span className="sr-only">I want to know this too: {q.text}. Votes:</span>
              {q.votes}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`wrap-anywhere ${q.answered ? "text-[#b6bfcd]" : ""}`}>{q.text}</p>
              <p className="text-sm text-[#b6bfcd]">
                {q.mine ? "You" : q.by}
                {q.answered ? ", answered" : ""}
              </p>
              {isMod || q.mine ? (
                <div className="-ml-3 flex">
                  {isMod ? (
                    <button
                      type="button"
                      onClick={() => void send({ do: "answered", id: q.id, on: !q.answered })}
                      className={plain}
                    >
                      {q.answered ? "Open again" : "Answered"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void send({ do: "unask", id: q.id })}
                    className={plain}
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

const MINUTES = [1, 2, 3, 5, 10, 15];

function TimerForm({ running, send }: { running: boolean; send: Send }) {
  const [own, setOwn] = useState("20");
  const start = (minutes: number) => void send({ do: "timer", seconds: Math.round(minutes * 60) });
  const minutes = Number(own);
  return (
    <div className="space-y-4">
      <p className="text-[#b6bfcd]">Everyone sees the time that is left.</p>
      <div className="grid grid-cols-3 gap-2">
        {MINUTES.map((m) => (
          <button key={m} type="button" onClick={() => start(m)} className={outlined}>
            {m} min
          </button>
        ))}
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (minutes > 0 && minutes <= 180) start(minutes);
        }}
      >
        <label className="flex-1">
          <span className="mb-1 block font-medium">Other length, in minutes</span>
          <input
            type="number"
            min={1}
            max={180}
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            className={field}
          />
        </label>
        <button type="submit" className={filled}>
          Start
        </button>
      </form>
      {running ? (
        <button
          type="button"
          onClick={() => void send({ do: "timer", seconds: 0 })}
          className={outlined}
        >
          Stop the timer
        </button>
      ) : null}
    </div>
  );
}
