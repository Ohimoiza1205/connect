"use client";
import { steady } from "@/lib/steady";
import type { Zone } from "@/lib/zones";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { InvitePeople, type Pickable } from "./invite-people";
import { saveMeeting, type MeetingFormState } from "@/server/actions/meetings";

export interface MeetingFormValues {
  id?: string;
  title: string;
  date: string;
  time: string;
  durationMin: number;
  timeZone: string;
  recurrence: string;
  /** Addresses already invited. */
  invitees: string[];
  /** People already invited by name. */
  picked: Pickable[];
  lobby: string;
  allowGuests: boolean;
  screenShare: string;
  hasPasscode: boolean;
}

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];
const durationLabel = (m: number) =>
  m < 60
    ? `${m} minutes`
    : m % 60 === 0
      ? `${m / 60} hour${m === 60 ? "" : "s"}`
      : `${Math.floor(m / 60)} h ${m % 60} min`;

/** Schedule or edit a meeting (F5). Security options follow D-025. */
export function MeetingForm({
  values,
  timeZones,
  people,
}: {
  values: MeetingFormValues;
  timeZones: Zone[];
  /** People this person can invite by name. */
  people: Pickable[];
}) {
  const [state, action, pending] = useActionState<MeetingFormState, FormData>(
    steady(saveMeeting),
    {},
  );
  const [passcodeMode, setPasscodeMode] = useState(values.hasPasscode ? "keep" : "off");
  const [lobby, setLobby] = useState(values.lobby);
  const form = useRef<HTMLFormElement>(null);
  // Something to correct: go to it, rather than leave the person at the button.
  useEffect(() => {
    if (state.error) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  const invalid = (name: string) => (state.field === name ? true : undefined);
  const durations = DURATIONS.includes(values.durationMin)
    ? DURATIONS
    : [...DURATIONS, values.durationMin].sort((a, b) => a - b);

  const lockSummary =
    (lobby === "nobody"
      ? "Anyone with the link joins directly"
      : lobby === "everyone"
        ? "You let everyone in"
        : "You let in people you did not invite") +
    (passcodeMode !== "off" ? ", with a passcode" : "");

  return (
    <form
      ref={form}
      className="space-y-6"
      noValidate
      action={action}
      onSubmit={(e) => {
        // Sent by hand so that a problem does not empty what was typed.
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <Field label="Title" htmlFor="title">
        <TextInput
          id="title"
          name="title"
          defaultValue={values.title}
          required
          maxLength={120}
          aria-invalid={invalid("title")}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 [&>:last-child]:max-sm:col-span-2">
        <Field label="Date" htmlFor="date">
          <TextInput
            id="date"
            name="date"
            type="date"
            defaultValue={values.date}
            required
            aria-invalid={invalid("date")}
          />
        </Field>
        <Field label="Start time" htmlFor="time">
          <TextInput
            id="time"
            name="time"
            type="time"
            defaultValue={values.time}
            required
            aria-invalid={invalid("time")}
          />
        </Field>
        <Field label="Length" htmlFor="durationMin">
          <Select id="durationMin" name="durationMin" defaultValue={String(values.durationMin)}>
            {durations.map((d) => (
              <option key={d} value={d}>
                {durationLabel(d)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Time zone" htmlFor="timeZone">
          <Select
            id="timeZone"
            name="timeZone"
            defaultValue={values.timeZone}
            aria-invalid={invalid("timeZone")}
          >
            {timeZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Repeat" htmlFor="recurrence">
          <Select id="recurrence" name="recurrence" defaultValue={values.recurrence}>
            <option value="none">Does not repeat</option>
            <option value="daily">Every day</option>
            <option value="weekdays">Every weekday (Monday to Friday)</option>
            <option value="weekly">Every week</option>
          </Select>
        </Field>
      </div>

      <InvitePeople
        people={people}
        picked={values.picked}
        emails={values.invitees}
        invalid={invalid("invitees")}
      />

      <details
        className="group border-y border-border-subtle"
        open={state.field === "passcode" || undefined}
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-md [&::-webkit-details-marker]:hidden">
          <span className="font-semibold">Security</span>
          <span className="min-w-0 flex-1 truncate text-sm text-text-2">{lockSummary}</span>
          <AppIcon
            name="chevronRight"
            className="text-muted transition-transform group-open:rotate-90"
          />
        </summary>
        <fieldset className="space-y-5 pt-2 pb-6">
          <legend className="sr-only">Who can get in</legend>
          <div className="space-y-2">
            <p id="lobby-label" className="text-sm font-medium">
              Who waits in the lobby until you let them in
            </p>
            <div role="radiogroup" aria-labelledby="lobby-label" className="space-y-1.5 text-sm">
              {[
                ["uninvited", "People you did not invite, and guests (recommended)"],
                ["everyone", "Everyone except you"],
                ["nobody", "Nobody: anyone with the link joins directly"],
              ].map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="lobby"
                    value={value}
                    checked={lobby === value}
                    onChange={() => setLobby(value!)}
                    className="size-4 accent-accent"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="allowGuests"
              defaultChecked={values.allowGuests}
              className="mt-0.5 size-4 accent-accent"
            />
            <span>
              <span className="font-medium">Allow guests without an account</span>
              <span className="block text-muted">
                {lobby === "nobody"
                  ? "Anyone with the link comes straight in."
                  : "They wait in the lobby until you let them in."}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="hostOnlyShare"
              defaultChecked={values.screenShare === "host"}
              className="mt-0.5 size-4 accent-accent"
            />
            <span>
              <span className="font-medium">Only you can share your screen</span>
              <span className="block text-muted">
                Useful for classes and large meetings. You can change it during the call.
              </span>
            </span>
          </label>
          <div className="space-y-2">
            <p id="pc-label" className="text-sm font-medium">
              Passcode
            </p>
            <p className="text-sm text-muted">
              Not needed in most cases: meeting links are long and cannot be guessed.
            </p>
            <div
              role="radiogroup"
              aria-labelledby="pc-label"
              className="flex flex-wrap gap-4 text-sm"
            >
              {(values.hasPasscode
                ? [
                    ["keep", "Keep the current passcode"],
                    ["set", "Set a new passcode"],
                    ["off", "Remove the passcode"],
                  ]
                : [
                    ["off", "No passcode"],
                    ["set", "Require a passcode"],
                  ]
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="passcodeMode"
                    value={value}
                    checked={passcodeMode === value}
                    onChange={() => setPasscodeMode(value!)}
                    className="size-4 accent-accent"
                  />
                  {label}
                </label>
              ))}
            </div>
            {passcodeMode === "set" ? (
              <Field
                label="New passcode"
                htmlFor="passcode"
                hint="4 to 20 letters or numbers. Share it with the people you invite."
              >
                <TextInput
                  id="passcode"
                  name="passcode"
                  autoComplete="off"
                  maxLength={20}
                  aria-invalid={invalid("passcode")}
                  className="max-w-60"
                />
              </Field>
            ) : null}
          </div>
        </fieldset>
      </details>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {values.id ? "Save and update invites" : "Save and send invites"}
        </Button>
        <p role="status" className="text-sm text-danger">
          {state.error}
        </p>
      </div>
    </form>
  );
}
