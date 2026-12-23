"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoLoader } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { CODE_LENGTH, CodeInput } from "./code-input";
import { Field, FinePrint, StepHeading, TextInput } from "./parts";

type Step = "email" | "code" | "checking" | "done";
const RESEND_SECONDS = 30;

const empty = () => Array.from({ length: CODE_LENGTH }, () => "");

function messageFor(error: { status?: number; code?: string } | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  if (error.status === 429) return "Too many tries. Please wait a minute and try again.";
  if (error.code === "SIGNUPS_PAUSED") {
    return "New accounts are paused for now, and there is no account with this email yet. Please try again later.";
  }
  if (error.code === "OTP_EXPIRED") return "That code has expired. Ask for a new one.";
  if (error.code === "TOO_MANY_ATTEMPTS") return "Too many wrong tries. Ask for a new code.";
  if (error.code === "INVALID_OTP") return "That code isn't right.";
  return "Something went wrong. Please try again.";
}

const COPY = {
  "sign-in": {
    title: "Sign in to Connect",
    intro: "Welcome back. Use the email you signed up with.",
    submit: "Continue",
    note: "We'll email you a 6-digit code. No password needed.",
    question: "New to Connect?",
    otherLabel: "Create an account",
    otherPath: "/sign-up",
  },
  "sign-up": {
    title: "Create your account",
    intro: "Free for everyone. It takes less than a minute.",
    submit: "Create account",
    note: "We'll email you a 6-digit code to confirm it's you. No password to remember.",
    question: "Already have an account?",
    otherLabel: "Sign in",
    otherPath: "/sign-in",
  },
} as const;

/**
 * The sign-in and sign-up screens (D-016, D-043, F1): Google, or email plus a 6-digit code. Both
 * send the same code, so a person who picks the wrong screen still gets in, and neither screen
 * reveals whether an email already has an account.
 */
export function SignInFlow({
  mode,
  googleEnabled,
  next,
  problem,
}: {
  mode: keyof typeof COPY;
  googleEnabled: boolean;
  next: string;
  /** The code of a Google sign-in that did not work, from the address. */
  problem?: string;
}) {
  const copy = COPY[mode];
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(empty);
  const [error, setError] = useState<string | null>(
    problem
      ? problem === "SIGNUPS_PAUSED"
        ? messageFor({ code: problem })
        : "Signing in with Google did not work. Try again, or use your email."
      : null,
  );
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextQuery = `?next=${encodeURIComponent(next)}`;
  const continueUrl = `/continue${nextQuery}`;

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });
    setBusy(false);
    if (err) return setError(messageFor(err));
    setDigits(empty());
    setStep("code");
    setResendIn(RESEND_SECONDS);
  }

  async function verify(code: string) {
    setStep("checking");
    setError(null);
    const { error: err } = await authClient.signIn.emailOtp({ email, otp: code });
    if (err) {
      setStep("code");
      setError(messageFor(err));
      setDigits(empty());
      setShake((n) => n + 1);
      return;
    }
    setStep("done");
    // A full page load on purpose: the server reads the new session cookie and redirects.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(continueUrl);
  }

  function onDigits(nextDigits: string[]) {
    setDigits(nextDigits);
    if (error) setError(null);
    if (nextDigits.every(Boolean) && nextDigits.join("").length === CODE_LENGTH)
      void verify(nextDigits.join(""));
  }

  if (step === "checking" || step === "done") {
    return (
      <div className="connect-step flex min-h-64 items-center">
        <LogoLoader
          label={step === "checking" ? "Checking your code" : "Signing you in"}
          className="items-start"
        />
      </div>
    );
  }

  if (step === "code") {
    return (
      <div className="connect-step space-y-6">
        <button
          type="button"
          onClick={() => setStep("email")}
          className="text-sm text-text-2 hover:text-text"
        >
          ← Back
        </button>
        <StepHeading ref={heading} title="Check your email">
          Enter the code we sent to <b className="font-semibold text-text">{email}</b>
        </StepHeading>
        <CodeInput digits={digits} onChange={onDigits} invalid={Boolean(error)} shakeKey={shake} />
        <p role="alert" className="min-h-5 text-sm text-danger">
          {error}
        </p>
        <FinePrint>
          <button
            type="button"
            disabled={resendIn > 0 || busy}
            onClick={() => void sendCode()}
            className="font-medium text-accent underline disabled:text-muted disabled:no-underline"
          >
            Resend code
          </button>
          {resendIn > 0 ? <span aria-live="off"> in {resendIn}s</span> : null}
          {" · "}
          <button type="button" className="text-accent underline" onClick={() => setStep("email")}>
            Use a different email
          </button>
        </FinePrint>
      </div>
    );
  }

  return (
    <div className="connect-step space-y-6">
      <StepHeading ref={heading} title={copy.title}>
        {copy.intro}
      </StepHeading>
      {googleEnabled ? (
        <>
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() =>
              void authClient.signIn.social({
                provider: "google",
                callbackURL: continueUrl,
                errorCallbackURL: `/${mode}${nextQuery}`,
                newUserCallbackURL: `/welcome${nextQuery}`,
              })
            }
          >
            <GoogleMark />
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void sendCode();
        }}
      >
        <Field label="Email" htmlFor="email">
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <p role="alert" className="min-h-0 text-sm text-danger empty:hidden">
          {error}
        </p>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={busy || !/^\S+@\S+\.\S+$/.test(email)}
        >
          {copy.submit}
        </Button>
      </form>
      <FinePrint>{copy.note}</FinePrint>
      <p className="border-t border-border pt-5 text-text-2">
        {copy.question}{" "}
        <Link
          href={next === "/home" ? copy.otherPath : `${copy.otherPath}${nextQuery}`}
          className="font-medium text-accent underline"
        >
          {copy.otherLabel}
        </Link>
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"
      />
      <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1c.9-2.8 3.5-4.9 6.6-4.9z"
      />
    </svg>
  );
}
