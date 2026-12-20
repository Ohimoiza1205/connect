"use client";
import { useState } from "react";
import { requestGuardian } from "@/app/(auth)/welcome/actions";
import { Button } from "@/components/ui/button";
import { Field, StepHeading, TextInput } from "./parts";

export function GuardianForm({
  submitLabel = "Send request",
  onSent,
}: {
  submitLabel?: string;
  onSent?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="connect-step">
        <StepHeading title="Request sent">
          When your parent or guardian says yes, you can start using Connect. Ask them to check
          their email.
        </StepHeading>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const result = await requestGuardian(email);
        setBusy(false);
        if (!result.ok) return setError(result.error ?? "Something went wrong.");
        setSent(true);
        onSent?.();
      }}
    >
      <Field label="Parent or guardian's email" htmlFor="guardian-email">
        <TextInput
          id="guardian-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="parent@example.com"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? "guardian-error" : undefined}
        />
      </Field>
      <p id="guardian-error" role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
