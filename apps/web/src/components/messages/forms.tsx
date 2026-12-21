"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { ActionForm, type FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";

type Action = (prev: FormResult, fd: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

export function NewConversationForm({
  action,
  classmates,
  adult,
}: {
  action: Action;
  classmates: { id: string; name: string }[];
  adult: boolean;
}) {
  return (
    <ActionForm action={action} className="space-y-3">
      {classmates.length > 0 ? (
        <Field label="Someone from your classes" htmlFor="to">
          <select
            id="to"
            name="to"
            className="h-12 w-full rounded-[10px] border border-border-strong bg-raised px-3.5"
            defaultValue=""
          >
            <option value="">Choose a person</option>
            {classmates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      {adult ? (
        <Field
          label={classmates.length > 0 ? "Or their email address" : "Their email address"}
          htmlFor="dm-email"
        >
          <TextInput id="dm-email" name="email" type="email" autoComplete="off" />
        </Field>
      ) : classmates.length === 0 ? (
        <p className="text-sm text-text-2">
          You can message people from your classes. Join a class to start.
        </p>
      ) : null}
      {classmates.length > 0 || adult ? <Button type="submit">Start conversation</Button> : null}
    </ActionForm>
  );
}

/** The message box. Enter sends; Shift+Enter makes a new line. */
export function Composer({ action, disabled }: { action: Action; disabled?: string }) {
  if (disabled) return <p className="text-sm text-text-2">{disabled}</p>;
  return (
    <ActionForm action={action} className="space-y-2">
      <label htmlFor="dm-body" className="sr-only">
        Message
      </label>
      <textarea
        id="dm-body"
        name="body"
        rows={2}
        maxLength={4000}
        required
        placeholder="Write a message"
        className={area}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <Button type="submit">Send</Button>
    </ActionForm>
  );
}

export function ReportForm({
  action,
  name,
  reasons,
}: {
  action: Action;
  name: string;
  reasons: Record<string, string>;
}) {
  return (
    <ActionForm action={action} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What is wrong?</legend>
        {Object.entries(reasons).map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input type="radio" name="reason" value={value} required className="size-4" />
            {label}
          </label>
        ))}
      </fieldset>
      <Field label="Anything else we should know (optional)" htmlFor="report-details">
        <textarea id="report-details" name="details" rows={3} maxLength={2000} className={area} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="include" defaultChecked className="mt-0.5 size-4" />
        Send {name}&apos;s last 10 messages with the report, so the team can see what happened.
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="block" defaultChecked className="mt-0.5 size-4" />
        Also block {name}
      </label>
      <Button type="submit" variant="danger">
        Send report
      </Button>
    </ActionForm>
  );
}

/** Refreshes the page every few seconds while it is visible, so new messages appear. */
export function AutoRefresh({ ms = 4000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
