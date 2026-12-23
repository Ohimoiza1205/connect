"use client";
import { Field, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

/** Create or edit an assignment (ASG-01). The due time is read in the teacher's time zone. */
export function AssignmentForm({
  action,
  submitLabel,
  timeZone,
  defaults,
}: {
  action: Action;
  submitLabel: string;
  timeZone: string;
  defaults?: {
    title: string;
    instructions: string;
    points: string;
    dueDate: string;
    dueTime: string;
    allowLate: boolean;
  };
}) {
  return (
    <ActionForm action={action} className="max-w-xl space-y-4" resetOnSuccess={false}>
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
      <Field label="Points" htmlFor="points" hint="Leave empty for work that is not graded.">
        <TextInput
          id="points"
          name="points"
          inputMode="numeric"
          className="max-w-32"
          defaultValue={defaults?.points ?? "100"}
        />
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
        <p className="text-sm text-text-2">Times are in your time zone ({timeZone}).</p>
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
      <Button type="submit">{submitLabel}</Button>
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

/** A student's typed answer, saved or handed in with the same form (ASG-02). */
export function WorkForm({
  action,
  text,
  editable,
  mayTurnIn,
  hasWork,
}: {
  action: Action;
  text: string;
  editable: boolean;
  mayTurnIn: boolean;
  hasWork: boolean;
}) {
  return (
    <ActionForm action={action} className="space-y-3" resetOnSuccess={false}>
      <Field label="Your answer (optional)" htmlFor="work-text">
        <textarea
          id="work-text"
          name="text"
          rows={5}
          maxLength={20000}
          className={area}
          defaultValue={text}
          readOnly={!editable}
        />
      </Field>
      {editable ? (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="intent" value="turn_in" disabled={!mayTurnIn}>
            {hasWork ? "Turn in" : "Mark as done"}
          </Button>
          <Button type="submit" name="intent" value="save" variant="secondary">
            Save answer
          </Button>
        </div>
      ) : null}
    </ActionForm>
  );
}

/** Grade and feedback for one student (ASG-04). "Return" shows both to the student. */
export function GradeForm({
  action,
  points,
  grade,
  feedback,
  more = false,
}: {
  action: Action;
  /** Other students are waiting for a grade. */
  more?: boolean;
  points: number | null;
  grade: string;
  feedback: string;
}) {
  return (
    <ActionForm action={action} className="max-w-xl space-y-3" resetOnSuccess={false}>
      {points !== null ? (
        <Field label={`Grade (out of ${points})`} htmlFor="grade">
          <TextInput
            id="grade"
            name="grade"
            inputMode="decimal"
            className="max-w-32"
            defaultValue={grade}
          />
        </Field>
      ) : (
        <p className="text-text-2">This assignment has no points.</p>
      )}
      <Field label="Feedback (optional)" htmlFor="feedback">
        <textarea
          id="feedback"
          name="feedback"
          rows={4}
          maxLength={10000}
          className={area}
          defaultValue={feedback}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        {more ? (
          <Button type="submit" name="intent" value="return_next">
            Return and open next
          </Button>
        ) : null}
        <Button type="submit" name="intent" value="return" variant={more ? "secondary" : "primary"}>
          Return to student
        </Button>
        <Button type="submit" name="intent" value="save" variant="secondary">
          Save draft
        </Button>
      </div>
    </ActionForm>
  );
}

export function PrivateCommentForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <Field label="Add a private comment" htmlFor="private-comment">
        <textarea id="private-comment" name="body" rows={2} maxLength={2000} className={area} />
      </Field>
      <Button type="submit" variant="secondary" size="sm">
        Send
      </Button>
    </ActionForm>
  );
}

export function WorkLinkForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="max-w-xl space-y-3">
      <Field label="Web address" htmlFor="work-url">
        <TextInput id="work-url" name="url" required placeholder="https://" inputMode="url" />
      </Field>
      <Button type="submit" variant="secondary">
        Add link
      </Button>
    </ActionForm>
  );
}

/** Hand in a copy of a whiteboard the student already has, or of a meeting they were in. */
export function CopyBoardForm({
  action,
  boards,
}: {
  action: Action;
  boards: { id: string; title: string }[];
}) {
  return (
    <ActionForm action={action} className="max-w-xl space-y-3">
      <Field
        label="Copy one of your whiteboards"
        htmlFor="copy-board"
        hint="Includes whiteboards from meetings you were in. The first one stays as it is."
      >
        <select
          id="copy-board"
          name="boardId"
          className="h-12 w-full rounded-lg border border-border-strong bg-raised px-3.5"
        >
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" variant="secondary">
        Add a copy
      </Button>
    </ActionForm>
  );
}
