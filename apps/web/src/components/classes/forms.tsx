"use client";
import { useState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { useUnsent } from "@/lib/unsent";
import { Button } from "@/components/ui/button";
import { KeepForm } from "@/lib/keep-form";
import { LaterFields } from "./later-fields";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

export function CreateClassForm({ action, me }: { action: Action; me: string }) {
  return (
    <ActionForm action={action} className="max-w-2xl space-y-5">
      <KeepForm id="class" me={me} />
      <Field label="Class name" htmlFor="name">
        <TextInput id="name" name="name" required maxLength={100} placeholder="Biology 101" />
      </Field>
      <Field
        label="Section (optional)"
        htmlFor="section"
        hint="For example a period, group or term."
      >
        <TextInput id="section" name="section" maxLength={100} />
      </Field>
      <Field label="Description (optional)" htmlFor="description">
        <textarea id="description" name="description" rows={3} maxLength={2000} className={area} />
      </Field>
      <Button type="submit">Create class</Button>
    </ActionForm>
  );
}

export function JoinClassForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-2">
      <div className="w-56">
        <Field label="Class code" htmlFor="code">
          <TextInput id="code" name="code" required autoComplete="off" placeholder="k7mq2zp" />
        </Field>
      </div>
      <Button type="submit" variant="secondary" size="lg">
        Join class
      </Button>
    </ActionForm>
  );
}

export function SingleButtonForm({
  action,
  label,
  variant = "primary",
}: {
  action: Action;
  label: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <ActionForm action={action} className="space-y-3">
      <Button type="submit" variant={variant}>
        {label}
      </Button>
    </ActionForm>
  );
}

export function PostForm({
  action,
  unsentKey,
  mayWait,
}: {
  action: Action;
  unsentKey: string;
  /** Teachers can choose when it is posted. */
  mayWait: boolean;
}) {
  const [later, setLater] = useState(false);
  const [sent, setSent] = useState(0);
  const [text, setText] = useUnsent(unsentKey);
  const [on, setOn] = useState(false);
  // One quiet line until someone wants to write.
  const open = on || text !== "" || later;
  return (
    <ActionForm
      action={action}
      className="space-y-2"
      onDone={() => {
        setText("");
        setLater(false);
        setSent((n) => n + 1);
      }}
    >
      <label htmlFor="post-body" className="sr-only">
        Share something with your class
      </label>
      <textarea
        data-kept
        id="post-body"
        name="body"
        rows={open ? 3 : 1}
        maxLength={5000}
        value={text}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        onChange={(e) => setText(e.target.value)}
        required
        placeholder="Write to your class"
        className={`${area} field-sizing-content max-h-80 ${open ? "min-h-24" : "min-h-12"}`}
      />
      {open ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" size="lg">
            {later ? "Post then" : "Post"}
          </Button>
          {mayWait && text !== "" ? (
            <LaterFields key={sent} what="Post later" onOpen={setLater} />
          ) : null}
        </div>
      ) : null}
    </ActionForm>
  );
}

export function CommentForm({ action, postId }: { action: Action; postId: string }) {
  const id = `comment-${postId}`;
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 -ml-2 min-h-11 rounded-md px-2 text-text-2 hover:bg-surface hover:text-text"
      >
        Add a comment
      </button>
    );
  }
  return (
    <ActionForm action={action} className="mt-4 flex flex-wrap items-start gap-2">
      <label htmlFor={id} className="sr-only">
        Add a class comment
      </label>
      <input
        id={id}
        name="body"
        maxLength={2000}
        required
        autoFocus
        placeholder="Everyone in the class can read it"
        className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-raised px-3 outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
      />
      <Button type="submit" variant="secondary" className="min-h-11">
        Comment
      </Button>
    </ActionForm>
  );
}

export function InviteForm({
  action,
  canInviteTeachers,
}: {
  action: Action;
  canInviteTeachers: boolean;
}) {
  return (
    <ActionForm action={action} className="space-y-3">
      <Field
        label="Invite by email"
        htmlFor="emails"
        hint="Separate addresses with commas or new lines."
      >
        <textarea id="emails" name="emails" rows={3} required className={area} />
      </Field>
      {canInviteTeachers ? (
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="sr-only">Invite as</legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="role"
              value="student"
              defaultChecked
              className="size-5 shrink-0 accent-accent"
            />
            Students
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="role"
              value="coteacher"
              className="size-5 shrink-0 accent-accent"
            />
            Co-teachers
          </label>
        </fieldset>
      ) : null}
      <Button type="submit">Send invitations</Button>
    </ActionForm>
  );
}

export function SettingsForm({
  action,
  values,
}: {
  action: Action;
  values: {
    name: string;
    section: string;
    description: string;
    joinApproval: boolean;
    studentsCanPost: boolean;
    studentsCanComment: boolean;
  };
}) {
  return (
    <ActionForm action={action} className="max-w-2xl space-y-5" resetOnSuccess={false}>
      <Field label="Class name" htmlFor="name">
        <TextInput id="name" name="name" required maxLength={100} defaultValue={values.name} />
      </Field>
      <Field label="Section (optional)" htmlFor="section">
        <TextInput id="section" name="section" maxLength={100} defaultValue={values.section} />
      </Field>
      <Field label="Description (optional)" htmlFor="description">
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={values.description}
          className={area}
        />
      </Field>
      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1 text-base font-semibold">Joining and the stream</legend>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            name="joinApproval"
            defaultChecked={values.joinApproval}
            className="mt-0.5 size-5 shrink-0 accent-accent"
          />
          <span>
            <span className="font-medium">
              Teachers approve people who join with the code or link
            </span>
            <span className="block text-muted">People you invite by email join straight away.</span>
          </span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="studentsCanPost"
            defaultChecked={values.studentsCanPost}
            className="size-5 shrink-0 accent-accent"
          />
          Students can post on the stream
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="studentsCanComment"
            defaultChecked={values.studentsCanComment}
            className="size-5 shrink-0 accent-accent"
          />
          Students can comment
        </label>
      </fieldset>
      <Button type="submit">Save</Button>
    </ActionForm>
  );
}

export function DeleteClassForm({ action, name }: { action: Action; name: string }) {
  return (
    <ActionForm action={action} className="max-w-2xl space-y-3">
      <Field label={`Type "${name}" to delete this class for everyone`} htmlFor="confirm">
        <TextInput id="confirm" name="confirm" autoComplete="off" required />
      </Field>
      <Button type="submit" variant="danger">
        Delete class
      </Button>
    </ActionForm>
  );
}

export function TransferForm({
  action,
  coteachers,
}: {
  action: Action;
  coteachers: { id: string; name: string }[];
}) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1.5">
        <label htmlFor="to" className="block text-sm font-medium">
          Hand the class to
        </label>
        <select
          id="to"
          name="to"
          className="h-10 rounded-md border border-border-strong bg-raised px-3"
        >
          {coteachers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" variant="secondary">
        Transfer ownership
      </Button>
    </ActionForm>
  );
}
