"use client";
import { useActionState, type ReactNode } from "react";
import type { AdminState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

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
  action: (prev: AdminState, form: FormData) => Promise<AdminState>;
  submitLabel: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  children?: ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState<AdminState, FormData>(action, {});
  return (
    <form action={run} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant={variant} disabled={pending}>
          {submitLabel}
        </Button>
        <p
          role={state.error ? "alert" : "status"}
          className={state.error ? "text-sm text-danger" : "text-sm text-success"}
        >
          {state.error ?? state.message}
        </p>
      </div>
    </form>
  );
}
