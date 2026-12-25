"use client";
import { useState } from "react";
import type { PollView } from "@/server/activities/rules";
import { CallIcon } from "./icons";

/** The options to choose from. One press answers a poll with one answer. */
export function PollAnswer({
  poll,
  onAnswer,
}: {
  poll: PollView;
  onAnswer: (choices: number[]) => Promise<unknown>;
}) {
  const [chosen, setChosen] = useState<number[]>(poll.mine ?? []);
  const [busy, setBusy] = useState(false);
  const save = async (choices: number[]) => {
    setBusy(true);
    await onAnswer(choices);
    setBusy(false);
  };
  return (
    <div>
      <div
        role="group"
        aria-label={poll.multiple ? "Choose all that fit" : "Choose one"}
        className="space-y-1.5"
      >
        {poll.options.map((o, i) => {
          const on = chosen.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              disabled={busy}
              onClick={() => {
                const next = poll.multiple
                  ? on
                    ? chosen.filter((c) => c !== i)
                    : [...chosen, i]
                  : [i];
                setChosen(next);
                if (!poll.multiple) void save(next);
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-md border px-3 py-2 text-left wrap-anywhere ${on ? "border-[#8ab4f8] bg-[#2a4478]" : "border-[#667082] hover:bg-white/10"}`}
            >
              <span className="flex-1">{o}</span>
              {on ? <CallIcon name="check" size={20} /> : null}
            </button>
          );
        })}
      </div>
      {poll.multiple ? (
        <button
          type="button"
          disabled={busy || chosen.length === 0}
          onClick={() => void save(chosen)}
          className="mt-2 h-11 w-full rounded-full bg-accent font-medium text-on-accent disabled:opacity-50"
        >
          {poll.mine ? "Change my answer" : "Send my answer"}
        </button>
      ) : null}
    </div>
  );
}

/** How everyone answered, with the right answer marked for a quiz question. */
export function PollResults({ poll }: { poll: PollView }) {
  if (!poll.counts) return null;
  return (
    <ul className="space-y-2.5">
      {poll.options.map((o, i) => {
        const n = poll.counts![i]!;
        const share = poll.answered ? Math.round((n / poll.answered) * 100) : 0;
        const right = poll.correct?.includes(i);
        const names = poll.names?.[i];
        return (
          <li key={i}>
            <p className="flex items-baseline gap-2">
              <span className={`flex-1 wrap-anywhere ${right ? "font-semibold" : ""}`}>
                {o}
                {right ? <span className="text-[#81c995]"> (right)</span> : null}
                {poll.mine?.includes(i) ? <span className="text-[#b6bfcd]"> (you)</span> : null}
              </span>
              <span className="tabular-nums text-[#b6bfcd]">
                {n}
                <span className="sr-only"> {n === 1 ? "person" : "people"}</span>, {share}%
              </span>
            </p>
            <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-white/10">
              <div
                className={`h-2 rounded-full ${right ? "bg-[#81c995]" : "bg-[#8ab4f8]"}`}
                style={{ width: `${share}%` }}
              />
            </div>
            {names?.length ? (
              <p className="mt-0.5 text-sm wrap-anywhere text-[#b6bfcd]">{names.join(", ")}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Over the video: the question that was just asked, or how it went. */
export function PollCard({
  poll,
  onAnswer,
  onClose,
}: {
  poll: PollView;
  onAnswer: (choices: number[]) => Promise<unknown>;
  onClose: () => void;
}) {
  return (
    <section
      aria-label={poll.state === "open" ? "Poll" : "Poll results"}
      className="absolute top-12 left-1/2 z-10 max-h-[calc(100%-4rem)] w-[min(24rem,calc(100%-1rem))] -translate-x-1/2 overflow-y-auto rounded-lg border border-[#3a4352] bg-[#222936] p-4 shadow-lg"
    >
      <div className="mb-2 flex items-start gap-2">
        <h2 className="flex-1 pt-1.5 font-semibold wrap-anywhere">{poll.question}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={poll.state === "open" ? "Close poll" : "Close results"}
          className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-md text-[#b6bfcd] hover:bg-white/10"
        >
          <CallIcon name="x" size={20} />
        </button>
      </div>
      {poll.state === "open" ? (
        <>
          <PollAnswer poll={poll} onAnswer={onAnswer} />
          <p className="mt-2 text-sm text-[#b6bfcd]">
            {poll.anonymous ? "Nobody sees who answered what." : "The host sees your name."}
          </p>
        </>
      ) : (
        <PollResults poll={poll} />
      )}
    </section>
  );
}
