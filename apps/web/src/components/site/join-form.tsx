"use client";
import { useActionState, useId, useState } from "react";
import { joinFromWebsite, type WebsiteJoinState } from "@/server/actions/join";
import { cn } from "@/lib/cn";

/** "Enter a code or link" box from the website hero. Works without JavaScript too. */
export function JoinForm({
  className,
  typed,
  bare,
}: {
  className?: string;
  typed?: string;
  /** Beside a button that stands on the same line: the label is only read out. */
  bare?: boolean;
}) {
  const [state, action, pending] = useActionState<WebsiteJoinState, FormData>(joinFromWebsite, {});
  const id = useId();
  const [code, setCode] = useState(state.typed ?? typed ?? "");
  return (
    <form action={action} className={cn("w-full", className)}>
      <label htmlFor={id} className={bare ? "sr-only" : "mb-2 block text-[0.9375rem] text-text-2"}>
        <span className="font-medium text-text">Someone invited you?</span> No account needed.
      </label>
      {/* Above the box: on a phone with large letters, what is under it can be off the screen. */}
      <p id={`${id}-error`} role="status" className="mb-2 text-sm text-danger empty:mb-0">
        {state.error}
      </p>
      <div className="join-row flex h-13 items-center rounded-full border border-border-strong bg-white pr-1.5 pl-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
        <input
          id={id}
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={bare ? "Meeting link or code" : "Link or code"}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-error` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent px-4 outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-full border border-transparent bg-accent-subtle px-5 font-semibold text-accent-hover hover:bg-[#d8e5fc] disabled:opacity-45"
        >
          Join
        </button>
      </div>
    </form>
  );
}
