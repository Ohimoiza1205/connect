"use client";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";

export function EmailPrefsForm({
  action,
  rows,
}: {
  action: (prev: FormResult, fd: FormData) => Promise<FormResult>;
  rows: { type: string; label: string; email: boolean }[];
}) {
  return (
    <ActionForm action={action} className="space-y-4" resetOnSuccess={false}>
      <fieldset>
        <legend className="mb-2 font-medium">Send me an email for</legend>
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.type}>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  name={`email:${r.type}`}
                  defaultChecked={r.email}
                  className="size-5 accent-accent"
                />
                {r.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <Button type="submit">Save</Button>
    </ActionForm>
  );
}
