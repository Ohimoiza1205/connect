import { unstable_rethrow } from "next/navigation";
import { startTransition, type FormEvent } from "react";

export const NOT_THROUGH = "Not sent. Check your connection and try again. Nothing was lost.";

/** A form action that answers with a sentence when the connection fails, and never ends the page. */
export function steady<S extends { error?: string }, D>(
  action: (prev: S, data: D) => Promise<S>,
): (prev: S, data: D) => Promise<S> {
  return async (prev, data) => {
    try {
      return await action(prev, data);
    } catch (error) {
      // Going to another page is how some actions end.
      unstable_rethrow(error);
      return { ...prev, ok: undefined, error: NOT_THROUGH } as S;
    }
  };
}

/**
 * For `onSubmit`: sends the form by hand. React empties a form after its action, also when the
 * answer is an error, and what someone typed would be gone.
 */
export const byHand = (run: (data: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
  startTransition(() => run(data));
};
