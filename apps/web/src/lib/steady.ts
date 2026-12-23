import { unstable_rethrow } from "next/navigation";

export const NOT_THROUGH =
  "That did not get through. Check your connection and try again. What you wrote is still here.";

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
