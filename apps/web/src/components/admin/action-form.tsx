"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { AdminState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useTell } from "./result";

type Action = (prev: AdminState, form: FormData) => Promise<AdminState>;

/**
 * After a refusal. A press before the page had loaded empties the form, so put back what was typed.
 * An authenticator code works once: that one is of no more use.
 */
function restore(form: HTMLFormElement | null, sent: FormData | null) {
  for (const field of form?.elements ?? []) {
    if (field instanceof HTMLInputElement && field.name === "totp") field.value = "";
    if (field instanceof HTMLTextAreaElement && field.value === "") {
      field.value = String(sent?.get(field.name) ?? "");
    }
  }
}

/**
 * Runs a server action from a form. What was typed stays when the server refuses, so a wrong
 * authenticator code does not cost someone their written reason.
 *
 * Never call a field in such a form "action": it hides the form's own, and a press before the page
 * has finished loading is then lost.
 */
export function useAdminForm(action: Action) {
  const tell = useTell();
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef<FormData>(null);
  const [state, run, pending] = useActionState<AdminState, FormData>(async (prev, data) => {
    sent.current = data;
    // What the action before this one did is no longer news.
    tell?.({});
    const next = await action(prev, data);
    if (!next.error) {
      form.current?.reset();
      if (next.message) tell?.(next);
    }
    return next;
  }, {});
  useEffect(() => {
    if (state.error) restore(form.current, sent.current);
  }, [state]);
  return {
    state,
    pending,
    /** Whether the page says what happened, so the form need not. */
    told: tell !== null,
    props: {
      ref: form,
      action: run,
      // React empties a form after its action. Starting it by hand leaves that to us.
      onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget, e.nativeEvent.submitter);
        startTransition(() => run(data));
      },
    },
  };
}

/**
 * A form that runs a server action and shows its result. Fields are passed as children, so pages
 * stay server-rendered; the server re-checks every permission (ADM-AC-03).
 */
export function ActionForm({
  action,
  submitLabel,
  describes,
  variant = "primary",
  small = false,
  children,
  className = "space-y-4",
}: {
  action: Action;
  submitLabel: string;
  /** Which row of a list the button is about, for people who hear the page. */
  describes?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  /** For a row of a list. Still large enough for a thumb on a phone. */
  small?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const { state, pending, told, props } = useAdminForm(action);
  const words = state.error ?? (told ? null : state.message);
  return (
    <form {...props} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        {/* Not "disabled" while it runs: that would take the keyboard focus away. */}
        <Button
          type="submit"
          variant={variant}
          aria-disabled={pending}
          className={cn(
            "aria-disabled:opacity-45",
            small && "min-h-9 px-3.5 text-sm max-md:min-h-11",
          )}
        >
          {submitLabel}
          {describes ? <span className="sr-only"> {describes}</span> : null}
        </Button>
        {words ? (
          <p
            role={state.error ? "alert" : "status"}
            className={state.error ? "text-sm text-danger" : "text-sm text-success"}
          >
            {words}
          </p>
        ) : null}
      </div>
    </form>
  );
}
