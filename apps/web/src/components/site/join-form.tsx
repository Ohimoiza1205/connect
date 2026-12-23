"use client";
import { useActionState, useId, useState } from "react";
import { joinFromWebsite, type WebsiteJoinState } from "@/server/actions/join";
import { cn } from "@/lib/cn";

/** "Enter a code or link" box from the website hero. Works without JavaScript too. */
export function JoinForm({ className }: { className?: string }) {
  const [state, action, pending] = useActionState<WebsiteJoinState, FormData>(joinFromWebsite, {});
  const id = useId();
  const [code, setCode] = useState("");
  return (
    <form action={action} className={cn("w-full", className)}>
      <label htmlFor={id} className="mb-2 block text-[15px] text-text-2">
        <span className="font-medium text-text">Got a code or link?</span> No account needed.
      </label>
      <div className="flex h-13 items-center rounded-lg border border-border-strong bg-white pr-1.5 pl-4 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
        <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" aria-hidden="true">
          <path
            fill="currentColor"
            d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z"
          />
        </svg>
        <input
          id={id}
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="abc-defg-hij"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-error` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-md border border-transparent bg-accent-subtle px-4 font-medium text-accent-hover hover:bg-[#dde6f9] disabled:opacity-45"
        >
          Join
        </button>
      </div>
      <p id={`${id}-error`} role="status" className="mt-1.5 text-sm text-danger empty:mt-0">
        {state.error}
      </p>
    </form>
  );
}
