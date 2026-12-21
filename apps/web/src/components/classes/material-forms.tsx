"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

/** Add classwork: a link, one of your boards, or a file (CLS-05). */
export function AddMaterial(props: {
  classId: string;
  addLink: Action;
  addBoard: Action;
  boards: { id: string; title: string }[];
  allowedText: string;
  maxMb: number;
}) {
  const [kind, setKind] = useState<"file" | "link" | "board">("file");
  return (
    <section aria-labelledby="add-h" className="rounded-lg border border-border-subtle p-4">
      <h2 id="add-h" className="text-base font-semibold">
        Add material
      </h2>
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
              className="size-4"
            />
            {label}
          </label>
        ))}
      </div>
      <div className="mt-4">
        {kind === "file" ? (
          <FileUpload classId={props.classId} allowedText={props.allowedText} maxMb={props.maxMb} />
        ) : kind === "link" ? (
          <ActionForm action={props.addLink} className="max-w-xl space-y-3">
            <Field label="Web address" htmlFor="url">
              <TextInput id="url" name="url" required placeholder="https://" inputMode="url" />
            </Field>
            <Field label="Title (optional)" htmlFor="link-title">
              <TextInput id="link-title" name="title" maxLength={200} />
            </Field>
            <Button type="submit">Add link</Button>
          </ActionForm>
        ) : props.boards.length === 0 ? (
          <p className="text-sm text-text-2">
            You have no boards yet. Make one under Boards, then add it here.
          </p>
        ) : (
          <ActionForm action={props.addBoard} className="max-w-xl space-y-3">
            <Field
              label="Board"
              htmlFor="boardId"
              hint="Teachers can edit it. Students can view it."
            >
              <select
                id="boardId"
                name="boardId"
                className="h-12 w-full rounded-[10px] border border-border-strong bg-raised px-3.5"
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
    </section>
  );
}

function FileUpload({
  classId,
  allowedText,
  maxMb,
}: {
  classId: string;
  allowedText: string;
  maxMb: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  return (
    <form
      className="max-w-xl space-y-3"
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
          const res = await fetch(`/api/classes/${classId}/files`, { method: "POST", body: data });
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            setMsg({ error: body.error ?? "The file could not be uploaded. Please try again." });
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
      <Field label="Choose a file" htmlFor="file" hint={`Up to ${maxMb} MB. ${allowedText}.`}>
        <input id="file" name="file" type="file" required className="block w-full text-sm" />
      </Field>
      <Field label="Title (optional)" htmlFor="file-title">
        <TextInput id="file-title" name="title" maxLength={200} />
      </Field>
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
