"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { inboxFor, suggestEmail } from "@/lib/mail-help";
import { CODE_LENGTH, CodeInput } from "./code-input";
import { Field, FinePrint, StepHeading, TextInput } from "./parts";

type Step = "email" | "code" | "checking" | "done";
const RESEND_SECONDS = 30;

/** Codes last 10 minutes (OTP_SECONDS on the server). */
const CODE_MS = 600_000;
const PENDING_KEY = "connect.pendingSignIn";

/**
 * Phones often drop a page from memory while the person reads their email. The address and time
 * (never the code) are kept for this tab only, so coming back lands on the code step.
 */
function rememberPending(email: string | null) {
  try {
    if (email) sessionStorage.setItem(PENDING_KEY, JSON.stringify({ email, at: Date.now() }));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Storage can be off in private windows; the flow works without it.
  }
}

function readPending(): { email: string; at: number } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null") as unknown;
    if (!v || typeof v !== "object" || !("email" in v) || !("at" in v)) return null;
    if (typeof v.email !== "string" || typeof v.at !== "number") return null;
    return Date.now() - v.at < CODE_MS ? { email: v.email, at: v.at } : null;
  } catch {
    return null;
  }
}

const empty = () => Array.from({ length: CODE_LENGTH }, () => "");

/** The server takes this many wrong tries for one code (auth.ts). */
const TRIES = 5;

function wrongCode(tries: number): string {
  if (tries >= TRIES)
    return "That code isn't right, and it can't be used any more. Ask for a new one.";
  if (tries === TRIES - 1)
    return "That code isn't right. You have one more try, or ask for a new one.";
  return "That code isn't right. If you got more than one email, use the newest.";
}

function messageFor(
  error: { status?: number; code?: string } | null | undefined,
  tries = 1,
): string {
  if (typeof navigator !== "undefined" && !navigator.onLine)
    return "You are offline. Your place is kept: try again when you are connected.";
  if (!error) return "Something went wrong. Please try again.";
  if (error.status === 429) return "Too many tries. Please wait a minute and try again.";
  if (error.code === "SIGNUPS_PAUSED") {
    return "New accounts are paused for now, and there is no account with this email yet. Please try again later.";
  }
  if (error.code === "NOT_INVITED") {
    return "Connect is by invitation for now, and this email address was not invited. Ask the person who told you about Connect to invite exactly this address. If you were invited at another one, use that. With Google, it is the address of your Google account that counts.";
  }
  if (error.code === "EMAIL_NOT_CONFIRMED") {
    return "Google has not confirmed your email address. Use your email here instead.";
  }
  if (error.code === "OTP_EXPIRED") return "That code has expired. Ask for a new one.";
  if (error.code === "TOO_MANY_ATTEMPTS") return "Too many wrong tries. Ask for a new code.";
  if (error.code === "INVALID_OTP") return wrongCode(tries);
  return "Something went wrong. Please try again.";
}

/** The code was right, or Google said yes, and still no account can be made. */
const REFUSED = new Set(["SIGNUPS_PAUSED", "NOT_INVITED", "EMAIL_NOT_CONFIRMED"]);

const COPY = {
  "sign-in": {
    title: "Sign in to Connect",
    intro: null,
    submit: "Continue",
    note: "We'll email you a 6-digit code.",
    question: "New to Connect?",
    otherLabel: "Create an account",
    otherPath: "/sign-up",
  },
  "sign-up": {
    title: "Create your account",
    intro: "Free for everyone.",
    submit: "Create account",
    note: "We'll email you a 6-digit code.",
    question: "Already have an account?",
    otherLabel: "Sign in",
    otherPath: "/sign-in",
  },
} as const;

/** When a link brought them here, say what signing in is for. Never names the meeting or class. */
function purposeOf(next: string): string | null {
  if (next.startsWith("/m/")) return "Then you go straight to your meeting.";
  if (next.startsWith("/classes/join/") || next.startsWith("/classes/invite/"))
    return "Then you go straight to your class.";
  if (next === "/boards/keep") return "Then your drawing becomes your first whiteboard.";
  if (next.startsWith("/boards/")) return "Then you go straight to the whiteboard.";
  return null;
}

type AuthError = { status?: number; code?: string };

/**
 * A code works once. On a weak connection the yes can get lost on its way back, and asking again
 * would then be answered with "that code isn't right". So look first whether we are signed in.
 */
async function checkCode(email: string, otp: string): Promise<AuthError | null> {
  let last: AuthError = {};
  for (let tries = 0; tries < 4; tries++) {
    if (tries > 0) {
      await new Promise((again) => setTimeout(again, 1500 * tries));
      const session = await authClient.getSession().catch(() => null);
      if (session?.data) return null;
    }
    const answer: { error: AuthError | null } = await authClient.signIn
      .emailOtp({ email, otp })
      .catch(() => ({ error: {} }));
    if (!answer.error) return null;
    last = answer.error;
    if (last.status && last.status < 502) return last;
  }
  return last;
}

const EMAIL = /^\S+@\S+\.\S+$/;

/**
 * The sign-in and sign-up screens (D-016, D-043, F1): Google, or email plus a 6-digit code. Both
 * send the same code, so a person who picks the wrong screen still gets in, and neither screen
 * reveals whether an email already has an account.
 */
export function SignInFlow({
  mode,
  googleEnabled,
  next,
  toMeet,
  invited = false,
  problem,
}: {
  mode: keyof typeof COPY;
  googleEnabled: boolean;
  next: string;
  /** They pressed "Start a meeting" on the website, and did not ask for an account. */
  toMeet?: boolean;
  /** New accounts are only for invited people now (D-072). */
  invited?: boolean;
  /** The code of a Google sign-in that did not work, from the address. */
  problem?: string;
}) {
  const copy = COPY[mode];
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(empty);
  const [error, setError] = useState<string | null>(
    problem
      ? REFUSED.has(problem)
        ? messageFor({ code: problem })
        : "Signing in with Google did not work. Try again, or use your email."
      : null,
  );
  const [shake, setShake] = useState(0);
  /** Wrong tries for the code that is out now. Asking again sends the same code. */
  const wrong = useRef({ email: "", tries: 0 });
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const suggestion = suggestEmail(email);
  const inbox = inboxFor(email);
  const nextQuery = `?next=${encodeURIComponent(next)}`;
  const continueUrl = `/continue${nextQuery}`;

  // Focus follows the steps, but the page never takes focus just because it loaded.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    if (step === "code") document.getElementById("code-1")?.focus();
    else heading.current?.focus();
  }, [step]);

  // Back from Google without having chosen: the page wakes up as it was left.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(false);
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  useEffect(() => {
    const pending = readPending();
    if (!pending) return;
    // Runs once after the first paint: storage cannot be read while rendering on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(pending.email);
    setStep("code");
    setResendIn(Math.max(0, RESEND_SECONDS - Math.floor((Date.now() - pending.at) / 1000)));
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode() {
    if (!EMAIL.test(email.trim())) {
      setError("Enter your full email address, like name@example.com.");
      emailInput.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.emailOtp
      .sendVerificationOtp({ email: email.trim(), type: "sign-in" })
      .catch(() => ({ error: {} }));
    setBusy(false);
    if (err) return setError(messageFor(err));
    if (wrong.current.email !== email.trim() || wrong.current.tries >= TRIES)
      wrong.current = { email: email.trim(), tries: 0 };
    setDigits(empty());
    setStep("code");
    setResendIn(RESEND_SECONDS);
    rememberPending(email.trim());
  }

  async function withGoogle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.signIn
      .social({
        provider: "google",
        callbackURL: continueUrl,
        errorCallbackURL: `/${mode}${nextQuery}`,
        newUserCallbackURL: `/welcome${nextQuery}`,
      })
      .catch(() => ({ error: {} }));
    // Without an error the browser is on its way to Google, and the button stays pressed.
    if (!err) return;
    setBusy(false);
    setError(messageFor(err));
  }

  function changeEmail() {
    rememberPending(null);
    setError(null);
    setStep("email");
  }

  async function verify(code: string) {
    setStep("checking");
    setError(null);
    const err = await checkCode(email.trim(), code);
    if (err) {
      // The code was right but no account may be made now: it will not work again, so start over.
      const paused = "code" in err && REFUSED.has(String(err.code));
      if (paused) rememberPending(null);
      setStep(paused ? "email" : "code");
      const refused = "code" in err ? err.code : null;
      if (refused === "INVALID_OTP") wrong.current.tries += 1;
      else if (refused) wrong.current.tries = 0;
      setError(messageFor(err, wrong.current.tries));
      setDigits(empty());
      setShake((n) => n + 1);
      return;
    }
    setStep("done");
    rememberPending(null);
    // A full page load on purpose: the server reads the new session cookie and redirects.
    // The short wait lets the ring close: the person sees that the code was right.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    setTimeout(() => window.location.assign(continueUrl), 550);
  }

  function onDigits(nextDigits: string[]) {
    setDigits(nextDigits);
    if (error) setError(null);
    if (nextDigits.every(Boolean) && nextDigits.join("").length === CODE_LENGTH)
      void verify(nextDigits.join(""));
  }

  if (step === "checking" || step === "done") {
    return (
      <div data-auth-step={step} className="connect-step flex min-h-72 items-center">
        {/* The ring beside it is what moves: one thing at a time. */}
        <p role="status" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
          {step === "checking" ? "Checking your code" : "Signing you in"}
        </p>
      </div>
    );
  }

  if (step === "code") {
    return (
      <div data-auth-step="code" className="connect-step space-y-6">
        <StepHeading ref={heading} title="Check your email">
          Enter the 6-digit code we sent to{" "}
          <b className="font-semibold wrap-anywhere text-text">{email}</b>{" "}
          <button type="button" className="font-medium text-accent underline" onClick={changeEmail}>
            Change
          </button>
        </StepHeading>
        <div>
          <CodeInput
            digits={digits}
            onChange={onDigits}
            invalid={Boolean(error)}
            shakeKey={shake}
          />
          <p role="alert" className="mt-3 text-danger empty:hidden">
            {error}
          </p>
        </div>
        {inbox ? (
          <a
            href={inbox.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}
          >
            {inbox.label}
          </a>
        ) : null}
        <FinePrint>
          No email? Look in your spam folder, or{" "}
          {resendIn > 0 ? (
            <span>
              ask for a new code in <span className="tabular-nums">{resendIn}</span> seconds.
            </span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendCode()}
              className="font-medium text-accent underline"
            >
              send a new code
            </button>
          )}
        </FinePrint>
      </div>
    );
  }

  return (
    <div data-auth-step="email" className="connect-step space-y-6">
      <StepHeading ref={heading} title={copy.title}>
        {toMeet
          ? "To start a meeting. Your guests need no account."
          : (purposeOf(next) ??
            (invited ? "Use the email address you were invited at." : copy.intro))}
      </StepHeading>
      {googleEnabled ? (
        <>
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            aria-disabled={busy}
            onClick={() => void withGoogle()}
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
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void sendCode();
        }}
      >
        <Field label="Email" htmlFor="email">
          <TextInput
            ref={emailInput}
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby="email-error"
            placeholder="name@example.com"
          />
        </Field>
        {suggestion ? (
          <button
            type="button"
            onClick={() => setEmail(suggestion)}
            className="flex min-h-11 w-full items-center gap-2 rounded-md bg-warning-subtle px-3 py-2 text-left"
          >
            <span>
              Did you mean <b className="font-semibold">{suggestion}</b>?
            </span>
          </button>
        ) : null}
        <p id="email-error" role="alert" className="text-danger empty:hidden">
          {error}
        </p>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          aria-disabled={busy}
          onClick={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          {copy.submit}
          {busy ? <span className="sr-only"> (sending your code)</span> : null}
          <AppIcon name="chevronRight" size={18} className="-mr-1" />
        </Button>
      </form>
      <FinePrint>{copy.note}</FinePrint>
      <p className="text-text-2">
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
