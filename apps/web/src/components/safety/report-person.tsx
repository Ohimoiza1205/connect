"use client";
import Link from "next/link";
import { useState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button, buttonVariants } from "@/components/ui/button";

type Action = (prev: FormResult, fd: FormData) => Promise<FormResult>;
type Met = { key: string; name: string; where: string };

const area =
  "w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";
/** More rows than this are found by typing. */
const SHOWN = 8;

/** Who, what, and send. The person someone came from is chosen already. */
export function BlockOrReport({
  action,
  people,
  chosen,
  reasons,
}: {
  action: Action;
  people: Met[];
  chosen: string | null;
  reasons: Record<string, string>;
}) {
  const start = people.find((p) => p.key === chosen) ?? null;
  const [who, setWho] = useState<string>(start?.key ?? "");
  const [find, setFind] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const q = find.trim().toLowerCase();
  const picked = people.find((p) => p.key === who) ?? null;
  const found = q
    ? people.filter((p) => `${p.name} ${p.where}`.toLowerCase().includes(q))
    : people.slice().sort((a, b) => Number(b.key === start?.key) - Number(a.key === start?.key));
  const rows = found.slice(0, SHOWN);
  // The chosen one stays in sight, whatever is typed after.
  if (picked && !rows.includes(picked)) rows.unshift(picked);
  const canBlock = picked !== null && picked.key.startsWith("u:");
  const row = "flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface";
  if (done) {
    // In place of the form: pressing Send again would send a second report.
    return (
      <div className="mt-6 space-y-4">
        <p ref={(el) => el?.focus()} tabIndex={-1} role="status" className="text-lg outline-none">
          {done}
        </p>
        <Link href="/home" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          Back to Home
        </Link>
      </div>
    );
  }
  return (
    <ActionForm
      action={action}
      className="mt-6 space-y-8"
      resetOnSuccess={false}
      onDone={(r) => setDone(r.ok ?? null)}
    >
      <fieldset>
        <legend className="text-lg font-semibold tracking-tight">Who is it about?</legend>
        {people.length > SHOWN ? (
          <div className="mt-3">
            <Field label="Find by name" htmlFor="find-met">
              <TextInput
                id="find-met"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                // Enter looks for a name here. It must not send a report about whoever is chosen.
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                autoComplete="off"
              />
            </Field>
          </div>
        ) : null}
        <div className="mt-2">
          {rows.map((p) => (
            <label key={p.key} className={row}>
              <input
                type="radio"
                name="who"
                value={p.key}
                checked={who === p.key}
                onChange={() => setWho(p.key)}
                className="size-5 shrink-0"
              />
              <span className="min-w-0">
                <span className="block font-medium wrap-anywhere">{p.name}</span>
                <span className="block text-sm text-text-2 wrap-anywhere">{p.where}</span>
              </span>
            </label>
          ))}
          <label className={row}>
            <input
              type="radio"
              name="who"
              value="other"
              checked={who === "other"}
              onChange={() => setWho("other")}
              className="size-5 shrink-0"
            />
            <span className="font-medium">Someone who is not in this list</span>
          </label>
        </div>
        {who === "other" ? (
          <div className="mt-2 pl-10">
            <Field label="Their name, or what they called themselves" htmlFor="met-name">
              <TextInput id="met-name" name="name" maxLength={120} autoComplete="off" />
            </Field>
          </div>
        ) : null}
      </fieldset>
      <fieldset>
        <legend className="text-lg font-semibold tracking-tight">What is wrong?</legend>
        <div className="mt-2">
          {Object.entries(reasons).map(([value, label]) => (
            <label key={value} className={row}>
              <input type="radio" name="reason" value={value} className="size-5 shrink-0" />
              {label}
            </label>
          ))}
        </div>
        <div className="mt-3">
          <Field label="What happened (optional)" htmlFor="met-details">
            <textarea id="met-details" name="details" rows={4} maxLength={2000} className={area} />
          </Field>
        </div>
      </fieldset>
      {canBlock ? (
        <div className="space-y-3">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="include" defaultChecked className="mt-1 size-5 shrink-0" />
            <span>
              If {picked.name} wrote to you, send their last 30 messages along, so the team can see
              what happened.
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="block" defaultChecked className="mt-1 size-5 shrink-0" />
            <span>
              Also block {picked.name}. They cannot message, call or invite you, and are not told.
              You may still see each other in classes and group meetings.
            </span>
          </label>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg">
          Send report
        </Button>
        {canBlock ? (
          <Button type="submit" name="do" value="block" variant="secondary" size="lg">
            Only block
          </Button>
        ) : null}
      </div>
    </ActionForm>
  );
}
