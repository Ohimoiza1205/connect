"use client";
import { startTransition, useActionState, useRef, type ReactNode } from "react";
import type { AdminState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { useTell } from "./result";

type Action = (prev: AdminState, form: FormData) => Promise<AdminState>;

/**
 * Runs a server action from a form. What was typed stays when the server refuses, so a wrong
 * authenticator code does not cost someone their written reason.
 */
export function useAdminForm(action: Action) {
  const tell = useTell();
  const form = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState<AdminState, FormData>(async (prev, data) => {
    const next = await action(prev, data);
    if (next.error) {
      // A code works once, so this one is of no more use.
      const code = form.current?.elements.namedItem("totp");
      if (code instanceof HTMLInputElement) code.value = "";
    } else {
      form.current?.reset();
      if (next.message) tell?.(next);
    }
    return next;
  }, {});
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
  variant = "primary",
  children,
  className = "space-y-4",
}: {
  action: Action;
  submitLabel: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  children?: ReactNode;
  className?: string;
}) {
  const { state, pending, told, props } = useAdminForm(action);
  const words = state.error ?? (told ? null : state.message);
  return (
    <form {...props} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant={variant} disabled={pending}>
          {submitLabel}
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
