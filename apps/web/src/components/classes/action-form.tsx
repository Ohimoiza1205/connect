"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";

export type FormResult = { error?: string; ok?: string; at?: number };

/**
 * A form for a server action that answers with an error or a short confirmation. The message
 * is announced to screen readers, and the form clears after a success.
 */
export function ActionForm({
  action,
  children,
  className,
  id,
  resetOnSuccess = true,
}: {
  action: (prev: FormResult, data: FormData) => Promise<FormResult>;
  children: ReactNode;
  className?: string;
  id?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, run] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} id={id} action={run} className={className}>
      {children}
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="text-sm text-success">
          {state.ok}
        </p>
      ) : null}
    </form>
  );
}
