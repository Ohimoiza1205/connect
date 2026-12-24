"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { saveText } from "@/lib/autosave";
import type { Answers, AskedQuestion } from "@/lib/quiz";
import { useDraft } from "@/lib/use-draft";
import { ActionForm, type FormResult } from "./action-form";
import { OtherWords, SignedOut, keepWords } from "./draft-notes";

/** A quiz to answer (D-083). Every answer is kept as it is given, and turned in with one press. */
export function QuizForm({
  action,
  saveUrl,
  owner,
  questions,
  answers: first,
  mayTurnIn,
  showsNow,
}: {
  action: (prev: FormResult, data: FormData) => Promise<FormResult>;
  saveUrl: string;
  owner: string;
  questions: AskedQuestion[];
  answers: Answers;
  mayTurnIn: boolean;
  /** The result comes at once, so there is no way back. */
  showsNow: boolean;
}) {
  const { value, state, other, draft } = useDraft<{ answers: Answers }>({
    url: saveUrl,
    owner,
    initial: { answers: first },
  });
  const router = useRouter();
  useEffect(() => {
    if (state === "refused") router.refresh();
  }, [state, router]);
  const { answers } = value;
  const put = (id: string, a: Answers[string]) => {
    const next = { ...answers, [id]: a };
    if (a.length === 0) delete next[id];
    draft.set({ answers: next });
  };
  const open = questions.filter((q) => !answers[q.id]?.length).length;
  return (
    <ActionForm className="space-y-7" resetOnSuccess={false} action={keepWords(draft, action)}>
      <input type="hidden" name="answers" value={JSON.stringify(answers)} />
      <ol className="space-y-7" data-kept>
        {questions.map((q, i) => {
          const a = answers[q.id];
          const label = `q-${q.id}`;
          return (
            <li key={q.id}>
              <div className="flex items-baseline justify-between gap-4">
                <p id={label} className="font-medium wrap-anywhere whitespace-pre-wrap">
                  {i + 1}. {q.text}
                </p>
                <span className="shrink-0 text-sm text-text-2">
                  {q.points} {q.points === 1 ? "point" : "points"}
                </span>
              </div>
              {q.kind === "choice" || q.kind === "choices" ? (
                <div
                  role={q.kind === "choice" ? "radiogroup" : "group"}
                  aria-labelledby={label}
                  className="mt-2 space-y-2"
                >
                  {q.kind === "choices" ? (
                    <p className="text-sm text-text-2">Choose all that are right.</p>
                  ) : null}
                  {q.options.map((o) => {
                    const on = Array.isArray(a) && a.includes(o.at);
                    return (
                      <label
                        key={o.at}
                        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2 ${on ? "border-accent bg-accent-subtle" : "border-border-strong bg-raised hover:bg-surface"}`}
                      >
                        <input
                          type={q.kind === "choice" ? "radio" : "checkbox"}
                          name={q.id}
                          checked={on}
                          onChange={() =>
                            put(
                              q.id,
                              q.kind === "choice"
                                ? [o.at]
                                : on
                                  ? (a as number[]).filter((n) => n !== o.at)
                                  : [...(Array.isArray(a) ? a : []), o.at].sort((m, n) => m - n),
                            )
                          }
                          className="size-5 shrink-0 accent-accent"
                        />
                        <span className="wrap-anywhere">{o.text}</span>
                      </label>
                    );
                  })}
                </div>
              ) : q.kind === "long" ? (
                <textarea
                  aria-labelledby={label}
                  rows={4}
                  maxLength={10000}
                  value={typeof a === "string" ? a : ""}
                  onChange={(e) => put(q.id, e.target.value)}
                  className="mt-2 field-sizing-content min-h-28 w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
                />
              ) : (
                <TextInput
                  aria-labelledby={label}
                  inputMode={q.kind === "number" ? "decimal" : undefined}
                  autoComplete="off"
                  maxLength={500}
                  value={typeof a === "string" ? a : ""}
                  onChange={(e) => put(q.id, e.target.value)}
                  // Enter goes on writing, it does not turn the quiz in.
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  className={`mt-2 ${q.kind === "number" ? "max-w-48" : ""}`}
                />
              )}
            </li>
          );
        })}
      </ol>
      {other ? (
        <OtherWords
          words={`${Object.keys(other.answers).length} of ${questions.length} questions answered.`}
          onChoose={(which) => draft.choose(which)}
        />
      ) : null}
      {state === "signed_out" ? <SignedOut /> : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button
          type="submit"
          name="intent"
          value="turn_in"
          size="lg"
          disabled={!mayTurnIn || other !== null}
          className="w-full sm:w-auto sm:min-w-44"
        >
          {open === 0 ? "Turn in" : `Turn in, ${open} not answered`}
        </Button>
        {mayTurnIn && showsNow ? (
          <p className="text-sm text-text-2">You cannot change it after that.</p>
        ) : null}
        <span
          role="status"
          className={`text-sm ${state === "failed" ? "text-danger" : "text-muted"}`}
        >
          {saveText(state)}
        </span>
      </div>
    </ActionForm>
  );
}
