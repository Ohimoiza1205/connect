"use client";
import { unstable_rethrow, usePathname } from "next/navigation";
import type { Draft } from "@/lib/draft";
import type { FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

/**
 * Runs a button that hands the words over itself. When it does not get through, the page stays
 * as it is, the words stay on it, and saving goes on.
 */
export function keepWords<T>(draft: Draft<T>, action: Action): Action {
  return async (prev, data) => {
    await draft.settle();
    const handed = draft.value;
    try {
      const result = await action(prev, data);
      if (result.error) draft.resume();
      else draft.done(handed);
      return result;
    } catch (error) {
      // Going to another page is how some buttons end.
      unstable_rethrow(error);
      draft.resume();
      return { error: "That did not get through. Your words are still here: try again." };
    }
  };
}

/** The same place holds other words, from another window or from before the connection went. */
export function OtherWords({
  words,
  onChoose,
}: {
  words: string;
  onChoose: (which: "mine" | "other") => void;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-lg bg-warning-subtle p-4">
      <p className="font-medium">There is another version of this. Which one do you want?</p>
      <p className="max-h-40 overflow-y-auto border-l-2 border-warning pl-3 wrap-anywhere whitespace-pre-wrap">
        {words.trim() || "It is empty."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChoose("mine")}
          className="h-11 rounded-md border border-border-strong bg-raised px-4 font-medium hover:bg-surface"
        >
          Keep what I see in the box
        </button>
        <button
          type="button"
          onClick={() => onChoose("other")}
          className="h-11 rounded-md border border-border-strong bg-raised px-4 font-medium hover:bg-surface"
        >
          Use the other version
        </button>
      </div>
    </div>
  );
}

export function SignedOut() {
  const path = usePathname();
  return (
    <p role="alert" className="text-sm">
      You are signed out. What you wrote is kept in this tab.{" "}
      <a
        href={`/sign-in?next=${encodeURIComponent(path)}`}
        className="font-medium text-accent underline"
      >
        Sign in again
      </a>{" "}
      and it comes back.
    </p>
  );
}
