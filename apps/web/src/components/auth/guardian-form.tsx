"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestGuardian } from "@/app/(auth)/welcome/actions";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "./parts";

export function GuardianForm({ submitLabel = "Send request" }: { submitLabel?: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const router = useRouter();

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        setSent("");
        const result = await requestGuardian(email).catch(() => ({
          ok: false,
          error: "It was not sent. Check your connection and try again.",
        }));
        setBusy(false);
        if (!result.ok) return setError(result.error ?? "Something went wrong.");
        setSent(`Sent to ${email}.`);
        setEmail("");
        // The page that waits says what happens now, and moves on when the answer comes.
        router.push("/waiting");
        router.refresh();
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
      <p role="status" className="text-sm text-success empty:hidden">
        {sent}
      </p>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
