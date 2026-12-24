"use client";
import { useState, type ReactNode } from "react";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import type { Quiz } from "@/lib/quiz";
import type { Rubric } from "@/lib/rubric";
import { LaterFields } from "./later-fields";
import { MadeEditor, type Made } from "./made-editor";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

type Defaults = {
  title: string;
  instructions: string;
  points: string;
  dueDate: string;
  dueTime: string;
  allowLate: boolean;
  topic?: string;
  made?: Made;
  quiz?: Quiz | null;
  rubric?: Rubric | null;
};

/** What an assignment says (ASG-01). The due time is read in the teacher's time zone. */
export function AssignmentFields({
  timeZone,
  defaults,
  topics = [],
  children,
}: {
  timeZone: string;
  /** What this class has already, to choose from. */
  topics?: string[];
  defaults?: Defaults;
  /** What is attached, under the instructions. */
  children?: ReactNode;
}) {
  return (
    <>
      <Field label="Title" htmlFor="title">
        <TextInput
          id="title"
          name="title"
          required
          maxLength={200}
          defaultValue={defaults?.title}
        />
      </Field>
      <Field label="Instructions (optional)" htmlFor="instructions">
        <textarea
          id="instructions"
          name="instructions"
          rows={6}
          maxLength={10000}
          className={area}
          defaultValue={defaults?.instructions}
        />
      </Field>
      {children}
      <MadeEditor made={defaults?.made} quiz={defaults?.quiz} rubric={defaults?.rubric}>
        <Field label="Points" htmlFor="points" hint="Leave empty for work that is not graded.">
          <TextInput
            id="points"
            name="points"
            inputMode="numeric"
            className="max-w-32"
            defaultValue={defaults?.points ?? "100"}
          />
        </Field>
      </MadeEditor>
      <Field label="Topic (optional)" htmlFor="topic">
        <TextInput
          id="topic"
          name="topic"
          maxLength={60}
          list="topics"
          autoComplete="off"
          className="max-w-xs"
          defaultValue={defaults?.topic}
        />
        <datalist id="topics">
          {topics.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </Field>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Due (optional)</legend>
        <div className="flex flex-wrap gap-3">
          <Field label="Date" htmlFor="dueDate">
            <TextInput
              id="dueDate"
              name="dueDate"
              type="date"
              className="w-44"
              defaultValue={defaults?.dueDate}
            />
          </Field>
          <Field label="Time" htmlFor="dueTime">
            <TextInput
              id="dueTime"
              name="dueTime"
              type="time"
              className="w-36"
              defaultValue={defaults?.dueTime || "23:59"}
            />
          </Field>
        </div>
        <p className="text-sm text-text-2">
          This is {timeZone.split("/").at(-1)!.replaceAll("_", " ")} time.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="allowLate"
            defaultChecked={defaults?.allowLate ?? true}
            className="size-5 shrink-0 accent-accent"
          />
          Accept work after the due time (marked late)
        </label>
      </fieldset>
    </>
  );
}

/** Changes an assignment. */
export function AssignmentForm({
  action,
  submitLabel,
  timeZone,
  defaults,
  topics,
}: {
  action: Action;
  submitLabel: string;
  timeZone: string;
  topics?: string[];
  defaults?: Defaults;
}) {
  return (
    <ActionForm action={action} className="max-w-2xl space-y-4" resetOnSuccess={false}>
      <AssignmentFields timeZone={timeZone} defaults={defaults} topics={topics} />
      <Button type="submit">{submitLabel}</Button>
    </ActionForm>
  );
}

/** Gives work that was saved for later to the class, now or at a time to choose (D-081). */
export function AssignForm({
  action,
  schedule,
  at,
}: {
  action: () => Promise<FormResult>;
  schedule: Action;
  /** When the class gets it by itself, in words. */
  at: string | null;
}) {
  return (
    <div className="space-y-2 rounded-lg bg-warning-subtle p-4">
      <ActionForm action={action} className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 basis-52 font-medium">
          {at ? `Your class gets this ${at}.` : "Your class does not see this yet."}
        </p>
        <Button type="submit" size="lg">
          {at ? "Assign now" : "Assign"}
        </Button>
      </ActionForm>
      <ActionForm action={schedule} className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {at ? (
          <button type="submit" className="min-h-11 font-medium text-accent hover:underline">
            Do not send it by itself
          </button>
        ) : (
          <ChooseTime />
        )}
      </ActionForm>
    </div>
  );
}

function ChooseTime() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <LaterFields what="Assign at a later time" onOpen={setOpen} />
      {open ? (
        <Button type="submit" variant="secondary" size="lg">
          Set the time
        </Button>
      ) : null}
    </>
  );
}

/** The same work for another class. */
export function CopyAssignmentForm({
  action,
  classes,
}: {
  action: Action;
  classes: { id: string; name: string }[];
}) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-2">
      <Select name="classId" aria-label="Class" className="max-w-64">
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary" size="lg">
        Copy to this class
      </Button>
    </ActionForm>
  );
}

export function DeleteAssignmentForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="max-w-md space-y-3">
      <p className="text-text-2">
        Deleting removes the assignment and all work students handed in for it, including files.
      </p>
      <Field label='Type "delete" to confirm' htmlFor="confirm">
        <TextInput id="confirm" name="confirm" autoComplete="off" required />
      </Field>
      <Button type="submit" variant="danger">
        Delete assignment
      </Button>
    </ActionForm>
  );
}

export function PrivateCommentForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <Field label="Add a private comment" htmlFor="private-comment">
        <textarea id="private-comment" name="body" rows={2} maxLength={2000} className={area} />
      </Field>
      <Button type="submit" variant="secondary" className="min-h-11">
        Send
      </Button>
    </ActionForm>
  );
}

/** One press reminds every student whose work is missing. */
export function RemindForm({ action }: { action: () => Promise<FormResult> }) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-3">
      <button type="submit" className="min-h-11 font-medium text-accent hover:underline">
        Remind them
      </button>
    </ActionForm>
  );
}
