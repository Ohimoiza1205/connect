"use client";
import { byHand, steady } from "@/lib/steady";
import { useActionState, useState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { requestDeletion, type ActionState } from "@/server/actions/account";

const send = steady(requestDeletion);

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(send, {});
  const [sure, setSure] = useState(false);
  // One press shows what is asked, so the red button and the box are not there by accident.
  if (!sure) {
    return (
      <Button variant="secondary" className="min-h-12 text-danger" onClick={() => setSure(true)}>
        Delete my account
      </Button>
    );
  }
  return (
    <form action={action} onSubmit={byHand(action)} className="space-y-3">
      <Field label='Type "delete" to confirm' htmlFor="confirm">
        <TextInput
          id="confirm"
          name="confirm"
          autoComplete="off"
          autoCapitalize="none"
          autoFocus
          aria-invalid={Boolean(state.error) || undefined}
          aria-describedby={state.error ? "delete-error" : undefined}
        />
      </Field>
      <p id="delete-error" role="alert" className="text-sm text-danger empty:hidden">
        {state.error}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" variant="danger" className="min-h-12" disabled={pending}>
          Delete my account
        </Button>
        <Button variant="secondary" className="min-h-12" onClick={() => setSure(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
