"use client";
import { unstable_rethrow } from "next/navigation";
import { byHand } from "@/lib/steady";
import { useActionState, type ComponentProps } from "react";

/**
 * A form of one button, for a press that has no words of its own when it fails. Without it, a
 * moment without connection takes the whole page away. Forms that already show a sentence use
 * `steady` (`src/lib/steady.ts`).
 */
export function SteadyForm({
  action,
  children,
  onSubmit,
  ...rest
}: Omit<ComponentProps<"form">, "action"> & {
  action: (data: FormData) => unknown;
}) {
  const [failed, run] = useActionState(async (_: boolean, data: FormData) => {
    try {
      await action(data);
      return false;
    } catch (error) {
      // Going to another page is how some actions end.
      unstable_rethrow(error);
      return true;
    }
  }, false);
  return (
    <form
      {...rest}
      action={run}
      onSubmit={(e) => {
        onSubmit?.(e);
        if (!e.defaultPrevented) byHand(run)(e);
      }}
    >
      {children}
      {failed ? (
        <p role="alert" className="mt-1 basis-full text-sm text-danger">
          Something went wrong. Check your connection and try again.
        </p>
      ) : null}
    </form>
  );
}
