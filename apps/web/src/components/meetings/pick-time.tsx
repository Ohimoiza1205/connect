"use client";
import { useState } from "react";
import { Field } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type FreeDay = {
  key: string;
  /** Such as "Mon" and "Jan 4", and both in full for a screen reader. */
  weekday: string;
  date: string;
  full: string;
  times: { at: string; label: string }[];
};

const DAYS_AT_ONCE = 7;
const choice =
  "cursor-pointer rounded-full border border-border-strong has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:ring-3 has-focus-visible:ring-accent/40";

/** Pick a day, then a time (D-083). */
export function PickTime({
  days,
  action,
}: {
  days: FreeDay[];
  /** Left out for the owner, who only looks. */
  action?: (prev: FormResult, fd: FormData) => Promise<FormResult>;
}) {
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const [at, setAt] = useState<string | null>(null);
  const day = days.find((d) => d.key === picked) ?? days[page * DAYS_AT_ONCE] ?? days[0]!;
  const shown = days.slice(page * DAYS_AT_ONCE, (page + 1) * DAYS_AT_ONCE);
  const turn = (by: number) => {
    setPage(page + by);
    setPicked(undefined);
    setAt(null);
  };
  const time = day.times.find((t) => t.at === at);
  const body = (
    <>
      <fieldset>
        <legend className="mb-2 text-[0.9375rem] font-medium">Day</legend>
        <div className="flex flex-wrap gap-2">
          {shown.map((d) => (
            <label key={d.key} className={cn(choice, "grid min-w-18 px-3 py-2 text-center")}>
              <input
                type="radio"
                name="day"
                value={d.key}
                checked={d.key === day.key}
                onChange={() => {
                  setPicked(d.key);
                  setAt(null);
                }}
                className="sr-only"
                aria-label={d.full}
              />
              <span aria-hidden="true" className="text-sm">
                {d.weekday}
              </span>
              <span aria-hidden="true" className="font-semibold">
                {d.date}
              </span>
            </label>
          ))}
        </div>
        {days.length > DAYS_AT_ONCE ? (
          <div className="mt-1 flex gap-4">
            {page > 0 ? (
              <button
                type="button"
                onClick={() => turn(-1)}
                className="min-h-11 font-medium text-accent hover:underline"
              >
                Earlier days
              </button>
            ) : null}
            {(page + 1) * DAYS_AT_ONCE < days.length ? (
              <button
                type="button"
                onClick={() => turn(1)}
                className="min-h-11 font-medium text-accent hover:underline"
              >
                Later days
              </button>
            ) : null}
          </div>
        ) : null}
      </fieldset>
      <fieldset key={day.key}>
        <legend className="mb-2 text-[0.9375rem] font-medium">{day.full}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 tight:grid-cols-2">
          {day.times.map((t) => (
            <label
              key={t.at}
              className={cn(choice, "grid min-h-12 place-items-center px-1 font-medium")}
            >
              <input
                type="radio"
                name="at"
                value={t.at}
                checked={t.at === at}
                onChange={() => setAt(t.at)}
                className="sr-only"
              />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
  if (!action) return <div className="space-y-6">{body}</div>;
  return (
    <ActionForm action={action} resetOnSuccess={false} className="space-y-6">
      {body}
      <Field label="What is it about? (optional)" htmlFor="about">
        <textarea
          id="about"
          name="about"
          rows={2}
          maxLength={500}
          className="w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
        />
      </Field>
      <Button type="submit" size="lg" disabled={!time}>
        {time ? `Book ${day.weekday}, ${day.date} at ${time.label}` : "Choose a time"}
      </Button>
    </ActionForm>
  );
}
