"use client";
import { useRouter } from "next/navigation";
import { startTransition, useRef, useState } from "react";
import { KeepForm } from "@/lib/keep-form";
import { AppIcon } from "@/components/app/icons";
import { TextInput } from "@/components/auth/parts";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FormResult } from "./action-form";
import { LaterFields } from "./later-fields";
import { AssignmentFields } from "./assignment-forms";

type Thing = { key: number; name: string; error?: string } & (
  { kind: "file"; file: File } | { kind: "link"; url: string } | { kind: "board"; boardId: string }
);

const way = buttonVariants({
  variant: "secondary",
  className:
    "min-h-11 cursor-pointer px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
});

/**
 * A new assignment, with its files, links and whiteboards on it before the class hears of it
 * (ASG-01). It is kept on the server first, everything is added to it, and only then is it
 * assigned: if a file does not arrive, no student gets half an assignment.
 */
export function NewAssignment({
  classId,
  me,
  timeZone,
  boards,
  allowedText,
  maxMb,
  keep,
  addLink,
  addBoard,
  assign,
  schedule,
  topics,
}: {
  classId: string;
  me: string;
  timeZone: string;
  boards: { id: string; title: string }[];
  allowedText: string;
  maxMb: number;
  /** Stores the words; the second time it changes what it stored. */
  keep: (id: string | null, fd: FormData) => Promise<{ id: string } | { error: string }>;
  addLink: (id: string, prev: FormResult, fd: FormData) => Promise<FormResult>;
  addBoard: (id: string, prev: FormResult, fd: FormData) => Promise<FormResult>;
  assign: (id: string) => Promise<FormResult>;
  schedule: (id: string, prev: FormResult, fd: FormData) => Promise<FormResult>;
  topics: string[];
}) {
  const router = useRouter();
  const [things, setThings] = useState<Thing[]>([]);
  const [open, setOpen] = useState<"link" | "board" | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const kept = useRef<string | null>(null);
  const count = useRef(0);
  const working = useRef(false);
  /** It gives itself to the class at a time to choose. */
  const [later, setLater] = useState(false);

  const add = (
    t:
      | Omit<Extract<Thing, { kind: "file" }>, "key">
      | Omit<Extract<Thing, { kind: "link" }>, "key">
      | Omit<Extract<Thing, { kind: "board" }>, "key">,
  ) => setThings((all) => [...all, { ...t, key: count.current++ } as Thing]);

  function addUrl() {
    const clean = url.trim();
    if (!clean) return;
    add({ kind: "link", url: clean, name: clean.replace(/^https?:\/\//i, "") });
    setUrl("");
    setOpen(null);
  }

  async function send(t: Thing, id: string): Promise<string | null> {
    if (t.kind === "file") {
      const data = new FormData();
      data.set("file", t.file);
      const res = await fetch(`/api/classes/${classId}/assignments/${id}/attachments`, {
        method: "POST",
        body: data,
      });
      if (res.ok) return null;
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return body.error ?? "This could not be added.";
    }
    const data = new FormData();
    if (t.kind === "link") data.set("url", t.url);
    else data.set("boardId", t.boardId);
    return (await (t.kind === "link" ? addLink : addBoard)(id, {}, data)).error ?? null;
  }

  async function run(fd: FormData, now: boolean) {
    if (working.current) return;
    working.current = true;
    setError(null);
    // An address that was typed and not added with the button is meant as well.
    const typed = open === "link" ? url.trim() : "";
    const all: Thing[] = typed
      ? [...things, { key: count.current++, kind: "link", url: typed, name: typed }]
      : things;
    if (typed) {
      setUrl("");
      setOpen(null);
    }
    setThings(all);
    try {
      setBusy("Saving");
      const saved = await keep(kept.current, fd);
      if ("error" in saved) return setError(saved.error);
      kept.current = saved.id;
      const left: Thing[] = [];
      for (const [i, t] of all.entries()) {
        setBusy(all.length > 1 ? `Adding ${i + 1} of ${all.length}` : `Adding ${t.name}`);
        const wrong = await send(t, saved.id).catch(() => "This did not get through.");
        if (wrong) left.push({ ...t, error: wrong });
      }
      setThings(left);
      if (left.length > 0)
        return setError(
          "Not everything could be added, so your class does not see the assignment yet. Take it away, or try again.",
        );
      if (now) {
        const r = later ? await schedule(saved.id, {}, fd) : await assign(saved.id);
        if (r.error) return setError(r.error);
      }
      setBusy(now && !later ? "Assigned" : "Saved");
      startTransition(() => router.push(`/classes/${classId}/assignments/${saved.id}`));
    } catch {
      setError("That did not get through. Everything is still here: try again.");
    } finally {
      working.current = false;
      setBusy((b) => (b === "Assigned" || b === "Saved" ? b : null));
    }
  }

  return (
    <form
      className="max-w-2xl space-y-5"
      aria-busy={busy !== null}
      // Enter in a one-line field would give the work to the whole class. The button does that.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        void run(new FormData(e.currentTarget), button?.value !== "later");
      }}
    >
      <KeepForm
        id={`assignment:${classId}`}
        me={me}
        answer={error}
        also="Files, links and whiteboards have to be added again."
      />
      <AssignmentFields timeZone={timeZone} topics={topics}>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2.5">
            <label className={way}>
              <AppIcon name="attach" size={20} className="text-accent" />
              File or photo
              <input
                type="file"
                multiple
                disabled={busy !== null}
                aria-describedby="new-file-hint"
                className="sr-only"
                onChange={(e) => {
                  for (const file of e.target.files ?? []) {
                    if (file.size > maxMb * 1024 * 1024)
                      setError(`${file.name} is larger than ${maxMb} MB.`);
                    else add({ kind: "file", file, name: file.name });
                  }
                  e.target.value = "";
                }}
              />
            </label>
            {boards.length > 0 ? (
              <button
                type="button"
                aria-expanded={open === "board"}
                onClick={() => setOpen(open === "board" ? null : "board")}
                className={way}
              >
                <AppIcon name="boards" size={20} className="text-accent" />
                Whiteboard
              </button>
            ) : null}
            <button
              type="button"
              aria-expanded={open === "link"}
              onClick={() => setOpen(open === "link" ? null : "link")}
              className={way}
            >
              <AppIcon name="link" size={20} className="text-accent" />
              Link
            </button>
          </div>
          <p id="new-file-hint" className="sr-only">
            Files up to {maxMb} MB. {allowedText}.
          </p>
          {open === "link" ? (
            <div className="flex gap-2">
              <TextInput
                aria-label="Web address"
                placeholder="https://"
                inputMode="url"
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  addUrl();
                }}
              />
              <Button type="button" variant="secondary" size="lg" onClick={addUrl}>
                Add
              </Button>
            </div>
          ) : null}
          {open === "board" ? (
            <ul className="max-h-72 overflow-y-auto rounded-lg border border-border-subtle">
              {boards.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!things.some((t) => t.kind === "board" && t.boardId === b.id))
                        add({ kind: "board", boardId: b.id, name: b.title });
                      setOpen(null);
                    }}
                    className="flex min-h-11 w-full items-center px-3.5 text-left hover:bg-surface"
                  >
                    {b.title}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {things.length > 0 ? (
            <ul
              aria-label="Attached"
              className="divide-y divide-border-subtle border-y border-border-subtle"
            >
              {things.map((t) => (
                <li key={t.key} className="flex items-center gap-3 py-1.5">
                  <AppIcon
                    name={t.kind === "file" ? "attach" : t.kind === "link" ? "link" : "boards"}
                    size={20}
                    className="text-text-2"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.name}</span>
                    {t.error ? <span className="block text-sm text-danger">{t.error}</span> : null}
                  </span>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setThings((all) => all.filter((x) => x.key !== t.key))}
                    className="min-h-11 text-text-2 hover:text-danger"
                  >
                    Remove<span className="sr-only"> {t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </AssignmentFields>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <LaterFields what="Assign at a later time" onOpen={setLater} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" value="now" disabled={busy !== null} className="min-w-32">
          {busy ?? (later ? "Assign then" : "Assign")}
        </Button>
        <Button
          type="submit"
          size="lg"
          value="later"
          variant="secondary"
          disabled={busy !== null}
          className={busy ? "invisible" : ""}
        >
          Save for later
        </Button>
      </div>
    </form>
  );
}
