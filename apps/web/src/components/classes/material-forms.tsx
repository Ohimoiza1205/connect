"use client";
import { SteadyForm } from "@/components/ui/steady-form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

/**
 * Add classwork: a link, one of your boards, or a file (CLS-05). Also used for assignment
 * attachments, with another heading and upload address.
 */
export function AddMaterial(props: {
  classId: string;
  addLink: Action;
  addBoard: Action;
  newBoard: () => Promise<void>;
  boards: { id: string; title: string }[];
  allowedText: string;
  maxMb: number;
  heading?: string;
  uploadUrl?: string;
}) {
  const [kind, setKind] = useState<"file" | "link" | "board">("file");
  return (
    <details className="group rounded-lg bg-surface px-4">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-md font-medium [&::-webkit-details-marker]:hidden">
        <AppIcon name="plus" className="text-accent" />
        {props.heading ?? "Add material"}
      </summary>
      <div className="pt-1 pb-5">
        <div
          role="radiogroup"
          aria-label="Kind of material"
          className="mt-3 flex flex-wrap gap-4 text-sm"
        >
          {(
            [
              ["file", "File"],
              ["link", "Link"],
              ["board", "Whiteboard"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                name="material-kind"
                checked={kind === value}
                onChange={() => setKind(value)}
                className="size-5 shrink-0 accent-accent"
              />
              {label}
            </label>
          ))}
        </div>
        <div className="mt-4">
          {kind === "file" ? (
            <FileUpload
              url={props.uploadUrl ?? `/api/classes/${props.classId}/files`}
              allowedText={props.allowedText}
              maxMb={props.maxMb}
            />
          ) : kind === "link" ? (
            <ActionForm action={props.addLink} className="max-w-2xl space-y-3">
              <Field label="Web address" htmlFor="url">
                <TextInput id="url" name="url" required placeholder="https://" inputMode="url" />
              </Field>
              <Field label="Title (optional)" htmlFor="link-title">
                <TextInput id="link-title" name="title" maxLength={200} />
              </Field>
              <Button type="submit">Add link</Button>
            </ActionForm>
          ) : (
            <div className="space-y-5">
              <SteadyForm action={props.newBoard}>
                <Button type="submit" variant="secondary" size="lg">
                  New whiteboard
                </Button>
              </SteadyForm>
              {props.boards.length === 0 ? null : (
                <ActionForm action={props.addBoard} className="max-w-2xl space-y-3">
                  <Field
                    label="Or one you have"
                    htmlFor="boardId"
                    hint="Teachers can edit it. Students can view it."
                  >
                    <select
                      id="boardId"
                      name="boardId"
                      className="h-12 w-full rounded-lg border border-border-strong bg-raised px-3.5"
                    >
                      {props.boards.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Button type="submit">Add board</Button>
                </ActionForm>
              )}
            </div>
          )}
        </div>
      </div>
    </details>
  );
}

/** Uploads one file to `url` (an upload route that applies FILE-02) and refreshes the page. */
export function FileUpload({
  url,
  allowedText,
  maxMb,
  idPrefix = "",
  withTitle = true,
}: {
  url: string;
  idPrefix?: string;
  withTitle?: boolean;
  allowedText: string;
  maxMb: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  return (
    <form
      className="max-w-2xl space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const file = data.get("file");
        if (!(file instanceof File) || file.size === 0) {
          setMsg({ error: "Choose a file first." });
          return;
        }
        if (file.size > maxMb * 1024 * 1024) {
          setMsg({ error: `That file is larger than ${maxMb} MB.` });
          return;
        }
        setBusy(true);
        setMsg({});
        try {
          const res = await fetch(url, { method: "POST", body: data });
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            setMsg({ error: body.error ?? "The file could not be uploaded. Try again." });
          } else {
            setMsg({ ok: "File added." });
            form.reset();
            router.refresh();
          }
        } catch {
          setMsg({ error: "The file could not be uploaded. Check your connection." });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label="Choose a file"
        htmlFor={`${idPrefix}file`}
        hint={`Up to ${maxMb} MB. ${allowedText}.`}
      >
        <input
          id={`${idPrefix}file`}
          name="file"
          type="file"
          required
          className="block w-full cursor-pointer rounded-lg border border-border-strong bg-raised pr-3 file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:border-r file:border-solid file:border-border-strong file:bg-surface file:px-4 file:font-medium"
        />
      </Field>
      {withTitle ? (
        <Field label="Title (optional)" htmlFor={`${idPrefix}file-title`}>
          <TextInput id={`${idPrefix}file-title`} name="title" maxLength={200} />
        </Field>
      ) : null}
      <Button type="submit" disabled={busy}>
        {busy ? "Uploading..." : "Upload"}
      </Button>
      {msg.error ? (
        <p role="alert" className="text-sm text-danger">
          {msg.error}
        </p>
      ) : null}
      {msg.ok ? (
        <p role="status" className="text-sm text-success">
          {msg.ok}
        </p>
      ) : null}
    </form>
  );
}
