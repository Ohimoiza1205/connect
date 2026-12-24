"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import { Button } from "@/components/ui/button";
import { saveText } from "@/lib/autosave";
import { marksAreSafe } from "@/lib/marks-gate";
import { useDraft } from "@/lib/use-draft";
import { OtherWords, SignedOut, keepWords } from "./draft-notes";
import { SCORE } from "./mark-parts";
import { SavedComments } from "./saved-comments";
import { ActionForm, type FormResult } from "./action-form";

/** The page that opens now is the one after "Return and next". */
let comesNext = false;
const goingOn = (yes: boolean) => {
  comesNext = yes;
};

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

/**
 * Grade and feedback for one student (ASG-04). Both are kept as a draft while the teacher
 * writes; only "Return" shows them to the student. Enter in the grade moves on to the feedback,
 * so a grade is never returned by accident.
 */
export function GradePanel({
  action,
  saveUrl,
  owner,
  points,
  grade,
  feedback,
  more,
  studentName,
  sawWork,
  saved,
}: {
  action: Action;
  saveUrl: string;
  owner: string;
  /** Other students are waiting for a grade. */
  more: boolean;
  points: number | null;
  grade: string;
  feedback: string;
  studentName: string;
  /** The work is on this page. If the student takes it back meanwhile, nothing is returned. */
  sawWork: boolean;
  /** Feedback this teacher keeps to use again. */
  saved: { id: string; text: string }[];
}) {
  const { value, state, other, draft } = useDraft({
    url: saveUrl,
    owner,
    initial: { grade, feedback },
  });
  const notes = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  /** What is written on the pages goes back with the grade, so it has to be there first. */
  const send: Action = async (prev, data) => {
    if (!(await marksAreSafe()))
      return {
        error:
          "What you wrote on the work is not saved, so nothing was returned. Try again in a moment, or load the page again.",
      };
    // Another teacher's newer grade is never replaced by a page that did not show it.
    if (draft.basedOn) data.set("stamp", draft.basedOn);
    goingOn(data.get("intent") === "return_next");
    return action(prev, data);
  };
  // After "Return and next" the hands stay on the keyboard. On a phone that would open the keys.
  useEffect(() => {
    if (comesNext && window.matchMedia("(hover: hover)").matches) box.current?.focus();
    goingOn(false);
  }, []);
  const change = (part: Partial<typeof value>) => draft.set({ ...value, ...part });
  // The points of a quiz or a grading table were added up beside this.
  const added = useEffectEvent((total: number) => change({ grade: String(total) }));
  useEffect(() => {
    const hear = (e: Event) => added((e as CustomEvent<number>).detail);
    window.addEventListener(SCORE, hear);
    return () => window.removeEventListener(SCORE, hear);
  }, []);
  return (
    <ActionForm className="space-y-4" resetOnSuccess={false} action={keepWords(draft, send)}>
      {sawWork ? <input type="hidden" name="seen" value="work" /> : null}
      <div
        className="space-y-4"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            primary.current?.click();
          }
        }}
      >
        {points !== null ? (
          <div>
            <label htmlFor="grade" className="text-[0.9375rem] font-medium">
              Grade <span className="sr-only">(out of {points})</span>
            </label>
            <div className="mt-1.5 flex items-baseline gap-2">
              <input
                data-kept
                ref={box}
                id="grade"
                name="grade"
                inputMode="decimal"
                autoComplete="off"
                value={value.grade}
                aria-invalid={state === "refused" || undefined}
                onChange={(e) => change({ grade: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    notes.current?.focus();
                  }
                }}
                className="h-14 w-24 rounded-lg border border-border-strong bg-raised px-3 text-center text-2xl font-semibold tabular-nums outline-none focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger"
              />
              <span className="text-lg text-text-2">out of {points}</span>
            </div>
            {state === "refused" ? (
              <p role="alert" className="mt-1.5 text-sm text-danger">
                Enter a number from 0 to {points}, such as 8 or 8.5.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-text-2">This assignment has no points.</p>
        )}
        <div className="space-y-1.5">
          <label htmlFor="feedback" className="block text-[0.9375rem] font-medium">
            Feedback
          </label>
          <textarea
            ref={notes}
            data-kept
            id="feedback"
            name="feedback"
            rows={5}
            maxLength={10000}
            value={value.feedback}
            placeholder={`What should ${studentName} know?`}
            onChange={(e) => change({ feedback: e.target.value })}
            className="field-sizing-content max-h-[45vh] min-h-32 w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
          />
          <SavedComments
            saved={saved}
            now={value.feedback}
            onUse={(text) =>
              change({ feedback: value.feedback ? `${value.feedback.trimEnd()}\n${text}` : text })
            }
          />
        </div>
      </div>
      {other ? (
        <OtherWords
          words={[other.grade && `Grade ${other.grade}.`, other.feedback].filter(Boolean).join(" ")}
          onChoose={(which) => draft.choose(which)}
        />
      ) : null}
      {state === "signed_out" ? <SignedOut /> : null}
      <div className="flex gap-2">
        {more ? (
          <Button
            ref={primary}
            type="submit"
            name="intent"
            value="return_next"
            size="lg"
            title="Ctrl+Enter"
            className="flex-1"
          >
            Return and next
          </Button>
        ) : null}
        <Button
          ref={more ? undefined : primary}
          type="submit"
          name="intent"
          value="return"
          size="lg"
          variant={more ? "secondary" : "primary"}
          title={more ? undefined : "Ctrl+Enter"}
          className={more ? "" : "flex-1"}
        >
          Return
        </Button>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted">
        {state === "saved"
          ? `Kept as a draft. ${studentName} sees it when you return it.`
          : saveText(state)}
      </p>
    </ActionForm>
  );
}
