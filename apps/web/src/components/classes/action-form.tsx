"use client";
import {
  startTransition,
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  type ReactNode,
} from "react";
import { FormAnswer } from "@/lib/keep-form";
import { steady } from "@/lib/steady";

export type FormResult = { error?: string; ok?: string; at?: number };

/**
 * A form for a server action that answers with an error or a short confirmation. The message
 * is announced to screen readers, and the form clears after a success, and only then: a mistake
 * or a lost connection keeps everything that was typed. Pressing twice sends once.
 */
export function ActionForm({
  action,
  children,
  className,
  id,
  resetOnSuccess = true,
  onDone,
}: {
  action: (prev: FormResult, data: FormData) => Promise<FormResult>;
  children: ReactNode;
  className?: string;
  id?: string;
  resetOnSuccess?: boolean;
  /** After a success, for forms that keep their words themselves. */
  onDone?: (result: FormResult) => void;
}) {
  const [state, run, pending] = useActionState(steady<FormResult, FormData>(action), {});
  const sent = useRef(0);
  /** The same until an answer comes, so what is sent again is not made twice (server/once.ts). */
  const once = useRef<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const done = useEffectEvent(() => {
    if (resetOnSuccess) ref.current?.reset();
    onDone?.(state);
  });
  useEffect(() => {
    // After a mistake was pointed out, the next press is a real one, however quick.
    if (state.error) sent.current = 0;
    if (state.ok) {
      once.current = null;
      done();
    }
  }, [state]);
  return (
    <form
      ref={ref}
      id={id}
      action={run}
      aria-busy={pending || undefined}
      className={className}
      onSubmit={(e) => {
        // Sent by hand: React empties a form after its action, also when the answer is an error.
        e.preventDefault();
        if (pending || Date.now() - sent.current < 700) return;
        sent.current = Date.now();
        const button = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(e.currentTarget, button);
        once.current ??= crypto.randomUUID();
        data.set("once", once.current);
        startTransition(() => run(data));
      }}
    >
      <FormAnswer value={state}>{children}</FormAnswer>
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
