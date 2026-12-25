"use client";
import { useState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";
import {
  BOOKING_AHEAD,
  BOOKING_BREAKS,
  BOOKING_LENGTHS,
  BOOKING_NOTICE,
  type BookingRules,
} from "@/lib/booking";
import { WEEKDAYS, weekdayName } from "@/lib/repeat";
import { durationLabel } from "./durations";

const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
const NOTICE = { 1: "1 hour", 4: "4 hours", 24: "1 day", 48: "2 days" };
const AHEAD = { 14: "2 weeks", 30: "1 month", 60: "2 months", 90: "3 months" };

/** When an adult is free for others to book (D-083). */
export function BookingForm({
  action,
  values,
  isNew,
}: {
  action: (prev: FormResult, fd: FormData) => Promise<FormResult>;
  values: Omit<BookingRules, "timeZone"> & { title: string; open: boolean };
  isNew: boolean;
}) {
  const [on, setOn] = useState(new Set(Object.keys(values.hours)));
  return (
    <ActionForm action={action} resetOnSuccess={false} className="space-y-6">
      <Field label="What is it for?" htmlFor="title">
        <TextInput id="title" name="title" defaultValue={values.title} maxLength={80} required />
      </Field>
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-[0.9375rem] font-medium">When you are free</legend>
        <ul className="divide-y divide-border-subtle rounded-lg border border-border-subtle">
          {MONDAY_FIRST.map((d) => {
            const [from, to] = values.hours[d] ?? ["09:00", "17:00"];
            const day = weekdayName(d);
            return (
              <li key={d} className="flex min-h-14 flex-wrap items-center gap-x-3 px-3 py-1.5">
                <label className="flex min-h-11 w-36 cursor-pointer items-center gap-3 font-medium">
                  <input
                    type="checkbox"
                    name={`on${d}`}
                    checked={on.has(d)}
                    onChange={(e) => {
                      const next = new Set(on);
                      if (e.target.checked) next.add(d);
                      else next.delete(d);
                      setOn(next);
                    }}
                    className="size-5 accent-accent"
                  />
                  {day}
                </label>
                <span hidden={!on.has(d)} className="min-w-0 max-sm:basis-full">
                  <span className="flex items-center gap-2">
                    <TextInput
                      type="time"
                      name={`from${d}`}
                      aria-label={`${day} from`}
                      defaultValue={from}
                      required={on.has(d)}
                      className="w-38 min-w-0 max-sm:flex-1"
                    />
                    <span aria-hidden="true">to</span>
                    <TextInput
                      type="time"
                      name={`to${d}`}
                      aria-label={`${day} to`}
                      defaultValue={to}
                      required={on.has(d)}
                      className="w-38 min-w-0 max-sm:flex-1"
                    />
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Length" htmlFor="durationMin">
          <Select id="durationMin" name="durationMin" defaultValue={String(values.durationMin)}>
            {BOOKING_LENGTHS.map((n) => (
              <option key={n} value={n}>
                {durationLabel(n)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Break between meetings" htmlFor="breakMin">
          <Select id="breakMin" name="breakMin" defaultValue={String(values.breakMin)}>
            {BOOKING_BREAKS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "None" : durationLabel(n)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Booked at least this long before" htmlFor="noticeHours">
          <Select id="noticeHours" name="noticeHours" defaultValue={String(values.noticeHours)}>
            {BOOKING_NOTICE.map((n) => (
              <option key={n} value={n}>
                {NOTICE[n]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="And at most this far ahead" htmlFor="daysAhead">
          <Select id="daysAhead" name="daysAhead" defaultValue={String(values.daysAhead)}>
            {BOOKING_AHEAD.map((n) => (
              <option key={n} value={n}>
                {AHEAD[n]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
        <input
          type="checkbox"
          name="open"
          defaultChecked={values.open}
          className="size-5 accent-accent"
        />
        Others can book now
      </label>
      <Button type="submit" size="lg">
        {isNew ? "Make the page" : "Save"}
      </Button>
    </ActionForm>
  );
}
