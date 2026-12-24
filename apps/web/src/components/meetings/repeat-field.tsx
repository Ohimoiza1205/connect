"use client";
import { useState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import {
  WEEKDAYS,
  daysOf,
  kindOf,
  makeRepeat,
  repeatText,
  splitRepeat,
  weekdayName,
  type RepeatKind,
} from "@/lib/repeat";

const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How often a meeting takes place, in the words of the date that was picked. */
export function RepeatField({
  value,
  date,
  invalid,
}: {
  value: string;
  /** The date in the form, YYYY-MM-DD, or half of one while it is typed. */
  date: string;
  invalid?: true;
}) {
  const [kind, setKind] = useState<RepeatKind>(kindOf(value));
  const chosen = daysOf(value);
  const known = /^[12]\d{3}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date));
  const words = (k: RepeatKind, plain: string) =>
    known ? capital(repeatText(makeRepeat(k, date, [], null, value))) : plain;
  const weekday = known ? ` on ${weekdayName(WEEKDAYS[new Date(date).getUTCDay()]!)}` : "";
  return (
    <div className="space-y-4">
      <Field label="Repeat" htmlFor="recurrence">
        <Select
          id="recurrence"
          name="recurrence"
          defaultValue={kindOf(value)}
          onChange={(e) => setKind(e.target.value as RepeatKind)}
        >
          <option value="none">Does not repeat</option>
          <option value="daily">Every day</option>
          <option value="weekdays">Every weekday (Monday to Friday)</option>
          <option value="weekly">Every week{weekday}</option>
          <option value="biweekly">Every 2 weeks{weekday}</option>
          <option value="monthly">{words("monthly", "Every month on this date")}</option>
          <option value="monthlyDay">{words("monthlyDay", "Every month on this weekday")}</option>
          <option value="days">On days you choose</option>
        </Select>
      </Field>
      {/* Hidden, not gone: what was kept from before a reload can be put back into them. */}
      <fieldset hidden={kind !== "days"}>
        <legend className="mb-1.5 text-[0.9375rem] font-medium">Which days</legend>
        <div className="flex flex-wrap gap-1.5">
          {MONDAY_FIRST.map((d) => (
            <label
              key={d}
              className="grid h-11 min-w-11 cursor-pointer place-items-center rounded-lg border border-border-strong px-2 text-sm font-medium has-checked:border-accent has-checked:bg-accent-subtle has-checked:text-accent has-focus-visible:ring-3 has-focus-visible:ring-accent/40"
            >
              <input
                type="checkbox"
                name={`on${d}`}
                defaultChecked={chosen.includes(d)}
                className="sr-only"
              />
              <span aria-hidden="true">{weekdayName(d).slice(0, 3)}</span>
              <span className="sr-only">{weekdayName(d)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div hidden={kind === "none"}>
        <Field label="Last date (optional)" htmlFor="until">
          <TextInput
            id="until"
            name="until"
            type="date"
            min={known ? date : undefined}
            defaultValue={splitRepeat(value).until ?? ""}
            aria-invalid={invalid}
          />
        </Field>
      </div>
    </div>
  );
}
