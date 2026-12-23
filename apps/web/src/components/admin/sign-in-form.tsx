"use client";
import { useActionState, useEffect, useRef, useState } from "react";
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
  const [other, setOther] = useState(false);
  const [again, setAgain] = useState(false);
  const onCodes = !other && first.step === "codes";
  const email = first.message ?? "";

  useEffect(() => heading.current?.focus(), [onCodes]);

  if (!onCodes) {
    return (
      <form
        action={(form) => {
          setOther(false);
          request(form);
        }}
        className="space-y-6"
      >
        <StepHeading ref={heading} title="Connect Admin">
          The private console for running Connect.
        </StepHeading>
        <Field label="Your Admin email" htmlFor="email">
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
    <div className="space-y-6">
      <form action={complete} className="space-y-6">
        <StepHeading ref={heading} title="Two codes">
          If {email} can open Admin, a code was just emailed to it. Enter it with the code from your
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
        <FinePrint>
          You are signed out after 30 minutes without use, and always after 8 hours.
        </FinePrint>
      </form>
      <div className="flex flex-wrap items-center gap-x-5 border-t border-border-subtle pt-3 text-sm">
        <form
          action={(form) => {
            setAgain(true);
            request(form);
          }}
        >
          <input type="hidden" name="email" value={email} />
          <button type="submit" disabled={requesting} className="min-h-10 underline">
            Send a new code
          </button>
        </form>
        <button type="button" onClick={() => setOther(true)} className="min-h-10 underline">
          Use another email
        </button>
        <p role="status" className="basis-full text-text-2">
          {again && !requesting
            ? "Asked for a new code. Only the newest one works. Nothing after a minute? Look in spam, or read docs/RUNBOOKS.md, section 11."
            : null}
        </p>
      </div>
    </div>
  );
}
