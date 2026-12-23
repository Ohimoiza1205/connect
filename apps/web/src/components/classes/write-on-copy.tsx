"use client";
import { Button } from "@/components/ui/button";
import { ActionForm, type FormResult } from "./action-form";

/** A worksheet is for writing on: each student has a copy of their own (D-071). */
export function WriteOnCopy({
  action,
  title,
  copy,
}: {
  action: (prev: FormResult) => Promise<FormResult>;
  title: string;
  /** Their copy, when it is part of their work already. */
  copy: boolean;
}) {
  return (
    <ActionForm action={action} className="space-y-2">
      <Button type="submit" className="min-h-11">
        {copy ? "Open your copy" : "Write on your copy"}
        <span className="sr-only"> of {title}</span>
      </Button>
    </ActionForm>
  );
}
