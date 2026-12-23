"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/app/avatar";
import { Field, TextInput } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";

type Action = (prev: FormResult, fd: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

/** Pick someone from your classes with one press, or (adults) type an email address. */
export function NewConversation({
  action,
  people,
  adult,
}: {
  action: Action;
  people: { id: string; name: string }[];
  adult: boolean;
}) {
  const [find, setFind] = useState("");
  const q = find.trim().toLowerCase();
  const found = q ? people.filter((p) => p.name.toLowerCase().includes(q)) : people;
  return (
    <div className="mt-4 space-y-8">
      {people.length > 0 ? (
        <div>
          <Field label="Someone from your classes" htmlFor="find-person">
            <TextInput
              id="find-person"
              type="search"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Type a name"
              autoComplete="off"
            />
          </Field>
          <ActionForm action={action} className="mt-2">
            <ul className="max-h-80 overflow-y-auto">
              {found.slice(0, 50).map((p) => (
                <li key={p.id}>
                  <button
                    type="submit"
                    name="to"
                    value={p.id}
                    className="flex min-h-14 w-full items-center gap-3 rounded-md px-2 text-left font-medium hover:bg-surface"
                  >
                    <Avatar id={p.id} name={p.name} size={36} />
                    <span className="sr-only">Message </span>
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
            {found.length === 0 ? (
              <p className="px-2 py-3 text-text-2">Nobody in your classes has that name.</p>
            ) : null}
          </ActionForm>
        </div>
      ) : null}
      {adult ? (
        <ActionForm action={action} className="space-y-3">
          <Field
            label={people.length > 0 ? "Or their email address" : "Their email address"}
            htmlFor="dm-email"
            hint="They need a Connect account."
          >
            <TextInput
              id="dm-email"
              name="email"
              type="email"
              autoComplete="off"
              placeholder="name@example.com"
            />
          </Field>
          <Button type="submit" variant="secondary" size="lg">
            Start conversation
          </Button>
        </ActionForm>
      ) : people.length === 0 ? (
        <p className="text-text-2">
          You can message people from your classes.{" "}
          <Link href="/classes" className="font-medium text-accent underline">
            Join a class
          </Link>{" "}
          to start.
        </p>
      ) : null}
    </div>
  );
}

export function ReportForm({
  action,
  name,
  reasons,
}: {
  action: Action;
  name: string;
  reasons: Record<string, string>;
}) {
  return (
    <ActionForm action={action} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What is wrong?</legend>
        {Object.entries(reasons).map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input type="radio" name="reason" value={value} required className="size-4" />
            {label}
          </label>
        ))}
      </fieldset>
      <Field label="Anything else we should know (optional)" htmlFor="report-details">
        <textarea id="report-details" name="details" rows={3} maxLength={2000} className={area} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="include" defaultChecked className="mt-0.5 size-4" />
        Send {name}&apos;s last 10 messages with the report, so the team can see what happened.
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="block" defaultChecked className="mt-0.5 size-4" />
        Also block {name}
      </label>
      <Button type="submit" variant="danger">
        Send report
      </Button>
    </ActionForm>
  );
}

/** Refreshes the page now and then while it is visible, for changes that send no signal. */
export function AutoRefresh({ ms = 20_000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
