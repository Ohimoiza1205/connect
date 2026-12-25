"use client";
import type { Zone } from "@/lib/zones";
import { byHand, steady } from "@/lib/steady";
import { useActionState } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { updateProfile, type ActionState } from "@/server/actions/account";

const send = steady(updateProfile);

export function ProfileForm(props: { name: string; timeZone: string; timeZones: Zone[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(send, {});
  return (
    <form action={action} onSubmit={byHand(action)} className="space-y-4">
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
          {props.timeZones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.label}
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
