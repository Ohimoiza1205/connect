"use client";
import { byHand, steady } from "@/lib/steady";
import { useActionState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { enterPasscode, type PassState } from "@/server/actions/meeting-pass";

const send = steady(enterPasscode);

export function PasscodeForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<PassState, FormData>(send, {});
  return (
    <form action={action} onSubmit={byHand(action)} className="space-y-4">
      <input type="hidden" name="code" value={code} />
      <Field label="Passcode" htmlFor="passcode">
        <TextInput
          id="passcode"
          name="passcode"
          autoComplete="off"
          autoFocus
          required
          maxLength={20}
          aria-invalid={state.error ? true : undefined}
          aria-describedby="pc-error"
        />
      </Field>
      <p id="pc-error" role="status" className="min-h-5 text-sm text-danger">
        {state.error}
      </p>
      <Button type="submit" disabled={pending} className="w-full">
        Continue
      </Button>
    </form>
  );
}
