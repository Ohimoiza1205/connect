"use client";
import { useActionState, useEffect, useRef } from "react";
import { completeStaffSignIn, requestStaffCode, type AdminState } from "@/app/admin/actions";
import { Field, FinePrint, StepHeading, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";

/** Staff sign-in: email, then the emailed code plus an authenticator code (ADM-AC-02). */
export function StaffSignInForm({ next }: { next: string }) {
  const [first, request, requesting] = useActionState<AdminState, FormData>(requestStaffCode, {});
  const [second, complete, completing] = useActionState<AdminState, FormData>(
    completeStaffSignIn,
    {},
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const onCodes = first.step === "codes" || second.step === "codes";
  const email = second.message ?? first.message ?? "";
  useEffect(() => heading.current?.focus(), [onCodes]);

  if (!onCodes) {
    return (
      <form action={request} className="space-y-6">
        <StepHeading ref={heading} title="Connect Admin">
          For the Connect team only. Sign in with your staff email.
        </StepHeading>
        <Field label="Staff email" htmlFor="email">
          <TextInput id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        {first.error ? (
          <p role="alert" className="text-sm text-danger">
            {first.error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={requesting}>
          Continue
        </Button>
      </form>
    );
  }

  return (
    <form action={complete} className="space-y-6">
      <StepHeading ref={heading} title="Two codes">
        If {email} is a staff address, we emailed it a code. Enter it with the code from your
        authenticator app.
      </StepHeading>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <Field label="Code from the email" htmlFor="code">
        <TextInput
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          className="tracking-widest"
        />
      </Field>
      <Field label="Authenticator code" htmlFor="totp">
        <TextInput
          id="totp"
          name="totp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          className="tracking-widest"
        />
      </Field>
      {second.error ? (
        <p role="alert" className="text-sm text-danger">
          {second.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={completing}>
        Sign in
      </Button>
      <FinePrint>Staff sessions end after 30 idle minutes, and always after 8 hours.</FinePrint>
    </form>
  );
}
