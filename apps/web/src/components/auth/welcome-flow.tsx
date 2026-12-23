"use client";
import Link from "next/link";
import { startTransition, useEffect, useRef, useState } from "react";
import { completeOnboarding } from "@/app/(auth)/welcome/actions";
import { LogoLoader } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { takeGuestName } from "@/lib/guest-name";
import { GuardianForm } from "./guardian-form";
import { Field, FinePrint, Select, StepHeading, TextInput } from "./parts";

type Step = "about" | "saving" | "guardian" | "setting_up";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** New account: name and date of birth on one screen, then the age rules (F1 steps 7 and 8). */
export function WelcomeFlow({ defaultName, next }: { defaultName: string; next: string }) {
  const [step, setStep] = useState<Step>("about");
  const [name, setName] = useState(defaultName);
  // Someone who was in a call as a guest just now has told us their name once already.
  useEffect(() => {
    const known = takeGuestName();
    if (known) startTransition(() => setName((now) => now || known));
  }, []);
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 110 }, (_, i) => String(thisYear - i));

  useEffect(() => heading.current?.focus(), [step]);

  async function submit() {
    if (!name.trim()) return setError("Please enter your name.");
    if (!month || !year) return setError("Please choose the month and year you were born.");
    setStep("saving");
    setError(null);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const result = await completeOnboarding({ name, month, year, timeZone });
    // Under 12 the server redirects to /too-young, and there is no result to handle.
    if (!result) return;
    if (!result.ok) {
      setStep("about");
      setError(result.error);
      return;
    }
    if (result.next === "home") {
      setStep("setting_up");
      // A full page load on purpose: the server reads the new session cookie and redirects.
      setTimeout(() => window.location.assign(next), 700);
    } else {
      setStep(result.next);
    }
  }

  if (step === "saving" || step === "setting_up") {
    return (
      <div className="connect-step flex min-h-64 items-center">
        <LogoLoader
          label={step === "saving" ? "Saving" : "Setting up your space"}
          className="items-start"
        />
      </div>
    );
  }

  if (step === "guardian") {
    return (
      <div className="connect-step space-y-6">
        <StepHeading ref={heading} title="Let's ask a parent">
          Because you&apos;re under 13, a parent or guardian needs to say yes first. We&apos;ll
          email them a link.
        </StepHeading>
        <GuardianForm />
      </div>
    );
  }

  return (
    <form
      className="connect-step space-y-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <StepHeading ref={heading} title="What should we call you?">
        This is how people will see you in calls and classes.
      </StepHeading>
      <Field label="Your name" htmlFor="name">
        <TextInput
          id="name"
          autoComplete="name"
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="First and last name"
        />
      </Field>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium">Date of birth</legend>
        <div className="grid grid-cols-2 gap-2">
          <Select
            aria-label="Month"
            required
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
          </Select>
          <Select aria-label="Year" required value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Year</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
        <p className="text-sm text-muted">Connect is for people 12 and older.</p>
      </fieldset>
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" size="lg" className="w-full">
        Continue
      </Button>
      <FinePrint>
        By continuing, you agree to the{" "}
        <Link href="/legal/terms" className="text-accent underline" target="_blank">
          Terms of Service
        </Link>{" "}
        and confirm you have read the{" "}
        <Link href="/legal/privacy" className="text-accent underline" target="_blank">
          Privacy Policy
        </Link>
        . Both are drafts pending legal review.
      </FinePrint>
    </form>
  );
}
