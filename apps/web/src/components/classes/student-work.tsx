"use client";
import { SteadyForm } from "@/components/ui/steady-form";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Field, TextInput } from "@/components/auth/parts";
import { AppIcon } from "@/components/app/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { saveText } from "@/lib/autosave";
import { useDraft } from "@/lib/use-draft";
import { OtherWords, SignedOut, keepWords } from "./draft-notes";
import { ActionForm, type FormResult } from "./action-form";

type Action = (prev: FormResult, data: FormData) => Promise<FormResult>;

const area =
  "w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20";

/**
 * A student's typed answer, kept as they write (ASG-02). The button says what it will do: turn
 * in when there is something to turn in, or mark as done when there is not.
 */
export function AnswerForm({
  action,
  saveUrl,
  owner,
  text,
  mayTurnIn,
  hasItems,
  children,
}: {
  action: Action;
  saveUrl: string;
  owner: string;
  text: string;
  mayTurnIn: boolean;
  hasItems: boolean;
  /** Ways to add work, between the answer and the button. They have forms of their own. */
  children: ReactNode;
}) {
  const { value, state, other, draft } = useDraft({ url: saveUrl, owner, initial: { text } });
  const router = useRouter();
  // Turned in after all, though its answer never came, or in another window: show it like that.
  useEffect(() => {
    if (state === "refused") router.refresh();
  }, [state, router]);
  const ready = hasItems || value.text.trim() !== "";
  return (
    <div className="space-y-5">
      <ActionForm
        id="answer"
        className="space-y-3"
        resetOnSuccess={false}
        action={keepWords(draft, action)}
      >
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="work-text" className="text-[0.9375rem] font-medium">
              Your answer
            </label>
            <span
              role="status"
              className={`text-sm ${state === "failed" ? "text-danger" : "text-muted"}`}
            >
              {saveText(state)}
            </span>
          </div>
          <textarea
            data-kept
            id="work-text"
            name="text"
            rows={6}
            maxLength={20000}
            placeholder="Write here, or add a file, a whiteboard or a link"
            className={`${area} field-sizing-content max-h-[60vh] min-h-52`}
            value={value.text}
            onChange={(e) => draft.set({ text: e.target.value })}
          />
          {other ? (
            <OtherWords words={other.text} onChoose={(which) => draft.choose(which)} />
          ) : null}
          {state === "signed_out" ? <SignedOut /> : null}
          {state === "refused" ? (
            <p role="alert" className="text-sm text-danger">
              This work is already turned in, perhaps in another window. Reload the page to see it.
            </p>
          ) : null}
        </div>
      </ActionForm>
      {children}
      {/* On a phone Turn in stays in reach once there is work; before that it covers nothing. */}
      <div
        className={
          ready
            ? "flex flex-wrap items-center gap-x-5 gap-y-2 max-lg:sticky max-lg:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] max-lg:-mx-5 max-lg:border-t max-lg:border-border-subtle max-lg:bg-bg max-lg:px-5 max-lg:py-3"
            : "flex flex-wrap items-center gap-x-5 gap-y-2"
        }
      >
        <Button
          type="submit"
          form="answer"
          variant={ready ? "primary" : "secondary"}
          name="intent"
          value="turn_in"
          size="lg"
          disabled={!mayTurnIn || other !== null}
          className="w-full sm:w-auto sm:min-w-44"
        >
          {ready ? "Turn in" : "Mark as done, with nothing added"}
        </Button>
        {mayTurnIn ? (
          <p className={`text-sm text-text-2 ${ready ? "max-lg:sr-only" : ""}`}>
            Your teacher sees your work when you turn it in, not before.
          </p>
        ) : null}
      </div>
    </div>
  );
}

const way = buttonVariants({
  variant: "secondary",
  className:
    "min-h-11 cursor-pointer px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
});

/** Three ways to add work, each one press away. Files upload as soon as they are chosen. */
export function AddWork({
  uploadUrl,
  allowedText,
  maxMb,
  addLink,
  newBoard,
  copyBoard,
  boards,
}: {
  uploadUrl: string;
  allowedText: string;
  maxMb: number;
  addLink: Action;
  newBoard: () => Promise<void>;
  copyBoard: Action;
  boards: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"link" | "board" | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(files: File[]) {
    setError(null);
    for (const file of files) {
      if (file.size > maxMb * 1024 * 1024) {
        setError(`${file.name} is larger than ${maxMb} MB.`);
        continue;
      }
      setUploading(file.name);
      const data = new FormData();
      data.set("file", file);
      try {
        const res = await fetch(uploadUrl, { method: "POST", body: data });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setError(body.error ?? `${file.name} could not be uploaded. Try again.`);
        }
        // Without a connection this would put the browser's own error page here.
        router.refresh();
      } catch {
        setError(`${file.name} could not be uploaded. Check your connection.`);
      }
    }
    setUploading(null);
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-3">
      <h4 className="sr-only">Add to your work</h4>
      <div className="flex flex-wrap gap-2.5">
        <label className={way}>
          <AppIcon name="attach" size={20} className="text-accent max-[26rem]:hidden" />
          <span className="min-w-0 truncate">
            {uploading ? `Uploading ${uploading}` : "File or photo"}
          </span>
          <input
            ref={input}
            id="work-file"
            type="file"
            multiple
            disabled={uploading !== null}
            aria-describedby="work-file-hint"
            className="sr-only"
            onChange={(e) => void upload([...(e.target.files ?? [])])}
          />
        </label>
        {boards.length > 0 ? (
          <button
            type="button"
            aria-expanded={open === "board"}
            onClick={() => setOpen(open === "board" ? null : "board")}
            className={way}
          >
            <AppIcon name="boards" size={20} className="text-accent max-[26rem]:hidden" />
            Whiteboard
          </button>
        ) : (
          <SteadyForm action={newBoard}>
            <button type="submit" className={way}>
              <AppIcon name="boards" size={20} className="text-accent max-[26rem]:hidden" />
              Whiteboard
            </button>
          </SteadyForm>
        )}
        <button
          type="button"
          aria-expanded={open === "link"}
          onClick={() => setOpen(open === "link" ? null : "link")}
          className={way}
        >
          <AppIcon name="link" size={20} className="text-accent max-[26rem]:hidden" />
          Link
        </button>
      </div>
      {open === "board" ? (
        <div className="space-y-5 rounded-lg bg-surface p-4">
          <SteadyForm action={newBoard}>
            <Button type="submit" variant="secondary" size="lg">
              Start an empty whiteboard
            </Button>
          </SteadyForm>
          <ActionForm action={copyBoard} className="space-y-3">
            <Field
              label="Or copy one you have"
              htmlFor="copy-board"
              hint="Boards from meetings you were in are here too. The first one stays as it is."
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
            <Button type="submit" variant="secondary" size="lg">
              Add a copy
            </Button>
          </ActionForm>
        </div>
      ) : null}
      {open === "link" ? (
        <ActionForm action={addLink} className="space-y-3 rounded-lg bg-surface p-4">
          <Field label="Web address" htmlFor="work-url">
            <TextInput
              id="work-url"
              name="url"
              required
              placeholder="https://"
              inputMode="url"
              autoFocus
            />
          </Field>
          <Button type="submit" variant="secondary" size="lg">
            Add link
          </Button>
        </ActionForm>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <p id="work-file-hint" className="sr-only">
        Files up to {maxMb} MB. {allowedText}.
      </p>
    </div>
  );
}
