"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { steady } from "@/lib/steady";
import { saveOneDate, type MeetingFormState } from "@/server/actions/meetings";
import { AlreadyBusy, InWords, timeIn, type Time } from "./busy";
import { DURATIONS, durationLabel } from "./durations";

export type OneDate = {
  /** The day the repeat puts it on, which names it. */
  day: string;
  label: string;
  date: string;
  time: string;
  durationMin: number;
};

/** Moves one date of a repeating meeting and leaves the others alone (D-065). */
export function OneDateForm({
  id,
  dates,
  timeZone,
}: {
  id: string;
  dates: OneDate[];
  timeZone: string;
}) {
  const [state, action, pending] = useActionState<MeetingFormState, FormData>(
    steady(saveOneDate),
    {},
  );
  const [day, setDay] = useState(dates[0]!.day);
  const chosen = dates.find((d) => d.day === day) ?? dates[0]!;
  const [typed, setTyped] = useState<{ day: string; at: Time } | null>(null);
  const at = typed?.day === day ? typed.at : { ...chosen, timeZone };
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.error) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  const invalid = (name: string) => (state.field === name ? true : undefined);
  const durations = DURATIONS.includes(chosen.durationMin)
    ? DURATIONS
    : [...DURATIONS, chosen.durationMin].sort((a, b) => a - b);
  return (
    <form
      ref={form}
      className="space-y-6"
      noValidate
      action={action}
      onChange={(e) => {
        if ((e.target as HTMLElement).id !== "day")
          setTyped({ day, at: timeIn(e.currentTarget, timeZone) });
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Field label="Which date" htmlFor="day">
        <Select id="day" name="day" value={day} onChange={(e) => setDay(e.target.value)}>
          {dates.map((d) => (
            <option key={d.day} value={d.day}>
              {d.label}
            </option>
          ))}
        </Select>
      </Field>
      {/* Another date starts from its own time. */}
      <div
        key={day}
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 tight:grid-cols-1 [&>:last-child]:max-sm:col-span-2 [&>:last-child]:tight:col-span-1"
      >
        <Field label="Move it to" htmlFor="date">
          <TextInput
            id="date"
            name="date"
            type="date"
            defaultValue={chosen.date}
            required
            aria-invalid={invalid("date")}
          />
        </Field>
        <Field label="Start time" htmlFor="time">
          <TextInput
            id="time"
            name="time"
            type="time"
            defaultValue={chosen.time}
            required
            aria-invalid={invalid("time")}
          />
        </Field>
        <Field label="Length" htmlFor="durationMin">
          <Select id="durationMin" name="durationMin" defaultValue={String(chosen.durationMin)}>
            {durations.map((d) => (
              <option key={d} value={d}>
                {durationLabel(d)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <InWords at={at} />
      <AlreadyBusy at={at} except={id} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          Move this date
        </Button>
        <p role="status" className="text-sm text-danger">
          {state.error}
        </p>
      </div>
    </form>
  );
}
