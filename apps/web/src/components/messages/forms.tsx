"use client";
import { useQuietRefresh } from "@/lib/unfinished";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { Field, TextInput } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";

type Action = (prev: FormResult, fd: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

/** One box: type a name to find someone from your classes, or (adults) a whole email address. */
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
  const email = adult && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q) ? find.trim() : null;
  if (people.length === 0 && !adult) {
    return (
      <p className="mt-4 text-text-2">
        You can message people from your classes.{" "}
        <Link href="/classes" className="font-medium text-accent underline">
          Join a class
        </Link>{" "}
        to start.
      </p>
    );
  }
  const row =
    "flex min-h-14 w-full items-center gap-3 rounded-md px-2 text-left font-medium hover:bg-surface";
  return (
    <ActionForm action={action} className="mt-4">
      <Field label={adult ? "Name or email address" : "Name"} htmlFor="find-person">
        <TextInput
          id="find-person"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder={adult && people.length === 0 ? "name@example.com" : "Type a name"}
          autoComplete="off"
          autoCapitalize="none"
        />
      </Field>
      {/* Enter in the box presses the first of these. */}
      <ul className="mt-2 max-h-[26rem] overflow-y-auto">
        {email ? (
          <li>
            <button type="submit" name="email" value={email} className={row}>
              <span className="grid size-9 place-items-center rounded-full bg-accent-subtle text-accent">
                <AppIcon name="messages" size={18} />
              </span>
              <span className="min-w-0 truncate">Message {email}</span>
            </button>
          </li>
        ) : (
          found.slice(0, 50).map((p) => (
            <li key={p.id}>
              <button type="submit" name="to" value={p.id} className={row}>
                <Avatar id={p.id} name={p.name} size={36} />
                <span className="sr-only">Message </span>
                {p.name}
              </button>
            </li>
          ))
        )}
      </ul>
      {q && !email && found.length === 0 ? (
        <p role="status" className="px-2 py-3 text-text-2">
          {adult
            ? "Nobody in your classes has that name. Type their whole email address to reach someone else on Connect."
            : "Nobody in your classes has that name."}
        </p>
      ) : null}
    </ActionForm>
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
        Send {name}&apos;s last 30 messages with the report, so the team can see what happened.
        Messages they deleted show as deleted.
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
  const refresh = useQuietRefresh();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, ms);
    return () => clearInterval(t);
  }, [refresh, ms]);
  return null;
}
