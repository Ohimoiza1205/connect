"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { decideReportsAction, reopenReportsAction, type AdminState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

/** Decide a case where it is read. The result takes the form's place, so nothing jumps away. */
export function CaseDecision({
  caseId,
  reportIds,
  name,
  canPause,
  paused,
  personId,
  decided,
}: {
  caseId: string;
  reportIds: string[];
  name: string | null;
  canPause: boolean;
  /** Already paused, so pausing again means keeping it so. */
  paused: boolean;
  /** For the way to undo a pause. Null when this role may not open accounts. */
  personId: string | null;
  decided: { outcome: string; note: string | null } | null;
}) {
  const [state, run, pending] = useActionState<AdminState, FormData>(decideReportsAction, {});
  const [, reopen, reopening] = useActionState<AdminState, FormData>(reopenReportsAction, {});
  const result = useRef<HTMLParagraphElement>(null);
  const wasOpen = useRef(!decided);
  useEffect(() => {
    // The button that had the focus is gone, so the focus goes to what replaced it.
    if (decided && wasOpen.current) result.current?.focus();
    wasOpen.current = !decided;
  }, [decided]);

  if (decided) {
    return (
      <div className="border-l-2 border-border-strong pl-3">
        <p ref={result} tabIndex={-1} className="outline-none">
          <span className="font-medium">
            {decided.outcome === "paused"
              ? "Decided: the account is paused."
              : "Closed without action."}
          </span>{" "}
          {decided.note ? <span className="text-text-2">{decided.note}</span> : null}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
          <form action={reopen}>
            {reportIds.map((id) => (
              <input key={id} type="hidden" name="report" value={id} />
            ))}
            <button type="submit" disabled={reopening} className="min-h-10 underline">
              Take back this decision
            </button>
          </form>
          {paused && personId ? (
            <Link
              href={`/admin/users/${personId}#actions`}
              className="inline-flex min-h-10 items-center underline"
            >
              Reactivate the account
            </Link>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <form action={run} className="max-w-xl">
      {reportIds.map((id) => (
        <input key={id} type="hidden" name="report" value={id} />
      ))}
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
          <Button type="submit" name="decision" value="pause" variant="danger" disabled={pending}>
            {paused ? "Keep paused" : `Pause ${name ?? "the account"}`}
          </Button>
        ) : null}
        <Button
          type="submit"
          name="decision"
          value="no_action"
          variant="secondary"
          disabled={pending}
        >
          No action needed
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
