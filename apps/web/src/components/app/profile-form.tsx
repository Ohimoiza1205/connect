"use client";
import { useActionState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { updateProfile, type ActionState } from "@/server/actions/account";
import { LANGUAGES } from "@/server/account";

export function ProfileForm(props: {
  name: string;
  timeZone: string;
  language: string;
  timeZones: string[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfile, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Name" htmlFor="name" hint="Shown to people in your calls and classes.">
        <TextInput
          id="name"
          name="name"
          defaultValue={props.name}
          required
          maxLength={80}
          autoComplete="name"
        />
      </Field>
      <Field label="Time zone" htmlFor="timeZone">
        <Select id="timeZone" name="timeZone" defaultValue={props.timeZone}>
          {props.timeZones.map((tz) => (
            <option key={tz} value={tz}>
              {tz.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Language" htmlFor="language" hint="More languages will be added later.">
        <Select id="language" name="language" defaultValue={props.language}>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <p role="status" className={state.error ? "text-sm text-danger" : "text-sm text-success"}>
          {state.error ?? state.message}
        </p>
      </div>
    </form>
  );
}
