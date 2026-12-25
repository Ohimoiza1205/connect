"use client";
import { byHand, steady } from "@/lib/steady";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { joinByCode, type MeetingFormState } from "@/server/actions/meetings";

const send = steady(joinByCode);

/** Paste a link or type a code (F4). */
export function JoinBox() {
  const [state, action, pending] = useActionState<MeetingFormState, FormData>(send, {});
  return (
    <form action={action} onSubmit={byHand(action)} className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex h-13 items-center rounded-full border border-border-strong bg-raised pr-1 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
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
          className="h-full min-w-0 flex-1 rounded-l-full bg-transparent pl-5 outline-none"
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={pending}
          className="border-transparent bg-surface hover:border-transparent hover:bg-border-subtle"
        >
          Join
        </Button>
      </div>
      <p id="join-error" role="status" className="px-5 text-sm text-danger empty:hidden">
        {state.error}
      </p>
    </form>
  );
}
