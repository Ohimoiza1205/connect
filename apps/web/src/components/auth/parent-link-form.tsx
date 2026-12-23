"use client";
import { useId, useState } from "react";
import { askForParentLink } from "@/app/(auth)/parent/actions";
import { ActionForm } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "./parts";

export function ParentLinkForm() {
  const id = useId();
  const [email, setEmail] = useState("");
  return (
    <ActionForm action={askForParentLink} resetOnSuccess={false} className="space-y-4">
      <Field label="Your email address" htmlFor={id} hint="The one our question was sent to.">
        <TextInput
          id={id}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Button type="submit" size="lg" className="w-full">
        Email me a link
      </Button>
    </ActionForm>
  );
}
