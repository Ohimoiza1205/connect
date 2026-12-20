"use client";
import { useActionState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { requestDeletion, type ActionState } from "@/server/actions/account";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(requestDeletion, {});
  return (
    <form action={action} className="space-y-3">
      <Field label='Type "delete" to confirm' htmlFor="confirm">
        <TextInput
          id="confirm"
          name="confirm"
          autoComplete="off"
          aria-invalid={Boolean(state.error) || undefined}
          aria-describedby={state.error ? "delete-error" : undefined}
        />
      </Field>
      <p id="delete-error" role="alert" className="text-sm text-danger empty:hidden">
        {state.error}
      </p>
      <Button type="submit" variant="danger" disabled={pending}>
        Delete my account
      </Button>
    </form>
  );
}
