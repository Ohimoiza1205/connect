"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { joinByCode, type MeetingFormState } from "@/server/actions/meetings";

/** Paste a link or type a code (F4). */
export function JoinBox() {
  const [state, action, pending] = useActionState<MeetingFormState, FormData>(joinByCode, {});
  return (
    <form action={action} className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex gap-2">
        <label htmlFor="join-code" className="sr-only">
          Meeting or class code, or link
        </label>
        <input
          id="join-code"
          name="code"
          // What was typed stays, so that one letter can be put right.
          defaultValue={state.typed}
          placeholder="Join with a code or link"
          autoComplete="off"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "join-error" : undefined}
          className="h-12 min-w-0 flex-1 rounded-md border border-border-strong bg-raised px-3 outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
        />
        <Button type="submit" variant="secondary" size="lg" disabled={pending}>
          Join
        </Button>
      </div>
      <p id="join-error" role="status" className="text-sm text-danger empty:hidden">
        {state.error}
      </p>
    </form>
  );
}
