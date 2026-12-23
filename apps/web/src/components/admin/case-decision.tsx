"use client";
import { useEffect, useRef } from "react";
import { decideReportsAction, reopenReportsAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { useAdminForm } from "./action-form";

/** A long name wraps instead of pushing the page wide. */
const BUTTON =
  "h-auto min-h-10 max-w-full whitespace-normal py-2 text-left break-words aria-disabled:opacity-45";

const ids = (reportIds: string[]) =>
  reportIds.map((id) => <input key={id} type="hidden" name="report" value={id} />);

function said(outcome: string, paused: boolean, gone: boolean): string {
  if (outcome === "paused" || outcome === "kept_paused") {
    if (gone) return "Decided: the account was paused. It has been erased since.";
    if (!paused) return "Decided: the account was paused. It is not paused any more.";
    return outcome === "paused"
      ? "Decided: the account is paused."
      : "Decided: the account stays paused.";
  }
  if (outcome === "let_in") {
    return paused
      ? "Decided: let back in. The account was paused again since."
      : "Decided: let back in.";
  }
  return paused ? "Closed. The account is still paused." : "Closed without action.";
}

/** Decide a case where it is read. The result takes the form's place, so nothing jumps away. */
export function CaseDecision({
  caseId,
  reportIds,
  name,
  canPause,
  paused,
  gone,
  decided,
}: {
  caseId: string;
  reportIds: string[];
  name: string | null;
  canPause: boolean;
  /** Paused right now, whatever was decided here. */
  paused: boolean;
  /** The account has been erased. */
  gone: boolean;
  decided: { outcome: string; note: string | null } | null;
}) {
  const decide = useAdminForm(decideReportsAction);
  const reopen = useAdminForm(reopenReportsAction);
  const result = useRef<HTMLParagraphElement>(null);
  const wasOpen = useRef(!decided);
  useEffect(() => {
    // The button that had the focus is gone, so the focus goes to what replaced it.
    if (decided && wasOpen.current) result.current?.focus();
    wasOpen.current = !decided;
  }, [decided]);
  const them = name || "this person";
  const undo =
    !canPause || !decided
      ? null
      : paused && decided.outcome === "paused"
        ? `Undo: let ${them} back in`
        : !paused && decided.outcome === "let_in"
          ? `Undo: pause ${them} again`
          : null;

  if (decided) {
    return (
      <div className="border-l-2 border-border-strong pl-3">
        <p ref={result} tabIndex={-1} className="outline-none">
          <span className="font-medium">{said(decided.outcome, paused, gone)}</span>{" "}
          {decided.note ? <span className="text-text-2">{decided.note}</span> : null}
        </p>
        <form {...reopen.props} className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
          {ids(reportIds)}
          {undo ? (
            <button
              type="submit"
              name="undo"
              value="1"
              aria-disabled={reopen.pending}
              className="min-h-10 text-left underline"
            >
              {undo}
            </button>
          ) : null}
          <button
            type="submit"
            aria-disabled={reopen.pending}
            className="min-h-10 text-left underline"
          >
            {undo ? "Only open the report again" : "Take back this decision"}
          </button>
          {reopen.state.error ? (
            <span role="alert" className="text-danger">
              {reopen.state.error}
            </span>
          ) : null}
        </form>
      </div>
    );
  }
  return (
    <form {...decide.props} className="max-w-xl">
      {ids(reportIds)}
      <label htmlFor={`why-${caseId}`} className="mb-1.5 block text-sm font-medium">
        What did you decide, and why?
      </label>
      <textarea
        id={`why-${caseId}`}
        name="reason"
        required
        minLength={5}
        maxLength={500}
        rows={2}
        className="w-full rounded-md border border-border-strong bg-raised px-3 py-2 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {canPause ? (
          <Button
            type="submit"
            name="decision"
            value="pause"
            variant="danger"
            aria-disabled={decide.pending}
            className={BUTTON}
          >
            {paused ? "Keep paused" : `Pause ${name || "the account"}`}
          </Button>
        ) : null}
        <Button
          type="submit"
          name="decision"
          value={paused && canPause ? "let_in" : "no_action"}
          variant="secondary"
          aria-disabled={decide.pending}
          className={BUTTON}
        >
          {paused && canPause ? `Close and let ${them} back in` : "No action needed"}
        </Button>
      </div>
      {decide.state.error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {decide.state.error}
        </p>
      ) : null}
    </form>
  );
}
