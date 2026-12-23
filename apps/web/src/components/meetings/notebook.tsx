"use client";
import { firstName } from "@/lib/names";
import { useEffect, useId, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { OtherWords, SignedOut } from "@/components/classes/draft-notes";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUnsent } from "@/lib/unsent";
import { cn } from "@/lib/cn";
import { dayWord } from "@/lib/relative-time";
import { dueIn, todoFrom } from "@/lib/todo-line";
import { saveText } from "@/lib/autosave";
import { useDraft } from "@/lib/use-draft";
import type { NotebookData, NotebookDay, NotebookTodo } from "@/server/meetings/notebook";

const field =
  "w-full rounded-md border border-border-strong bg-raised px-3 text-text placeholder:text-muted";

/** A day written YYYY-MM-DD as a moment both ends of the comparison can agree on. */
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const localNow = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
};
const say = (day: string) => dayWord(noon(day), noon(localNow().date), "UTC");
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const WHY: Record<string, string> = {
  full: "This day has as many as it can hold.",
  not_theirs: "You cannot give that to this person.",
  bad_date: "Choose a day from today on.",
  too_many: "That is a lot at once. Wait a moment, then try again.",
  forbidden: "The host has turned off writing for now.",
  not_found: "You can no longer open these notes.",
};

/** The meeting's notes, kept in step with the server after every change. */
function useNotebook(code: string, initial: NotebookData | null, onChanged?: () => void) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/meetings/${code}/notes`;
  const send = async (method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown) => {
    try {
      const res = await fetch(url, {
        method,
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      const answer = (await res.json()) as NotebookData & { error?: string };
      if (!res.ok) {
        setError(WHY[answer.error ?? ""] ?? "That did not work. Try again.");
        return false;
      }
      setError(null);
      setData(answer);
      if (method !== "GET") onChanged?.();
      return true;
    } catch {
      // Reading again in the background fails quietly; what someone just did does not.
      if (method !== "GET") setError("No connection. Your line is still here, try again.");
      return false;
    }
  };
  return { data, error, send, url };
}
type Send = ReturnType<typeof useNotebook>["send"];

/** Beside the call: the plan, what is still open, today's notes and a line to write on. */
export function CallNotebook({
  code,
  version,
  onChanged,
}: {
  code: string;
  /** Goes up when someone else in the call wrote something. */
  version: number;
  onChanged: () => void;
}) {
  const { data, error, send, url } = useNotebook(code, null, onChanged);
  const end = useRef<HTMLDivElement>(null);
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
  useEffect(() => {
    void latest.current("GET");
  }, [version]);
  const today = data?.days.find((d) => d.day === data.day);
  const count = (today?.notes.length ?? 0) + (today?.todos.length ?? 0);
  useEffect(() => {
    if (count > 0) end.current?.scrollIntoView({ block: "nearest" });
  }, [count]);
  if (!data) {
    return <p className="px-4 text-text-2">{error ?? "Opening the notes"}</p>;
  }
  const open = stillOpen(data);
  return (
    <>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-4" tabIndex={0}>
        {data.isMod || today?.plan ? (
          <Plan
            key={data.day}
            url={url}
            day={data.day}
            plan={today?.plan ?? ""}
            edit={data.isMod && data.mayWrite}
            me={data.me}
            onSaved={() => {
              void send("GET");
              onChanged();
            }}
          />
        ) : null}
        {open.length > 0 ? (
          <section aria-labelledby="open-h">
            <h3 id="open-h" className="text-sm font-semibold text-text-2">
              Still open from before
            </h3>
            <Todos todos={open} send={send} />
          </section>
        ) : null}
        <Entries day={today} send={send} />
        {count === 0 ? (
          <p className="text-[0.9375rem] text-text-2">
            {data.mayWrite
              ? "Write down what matters. Everyone here with an account can read it, now and after the call."
              : "Nothing written yet."}
          </p>
        ) : null}
        <div ref={end} />
      </div>
      <div className="border-t border-border p-3">
        <Problem error={error} />
        {data.mayWrite ? (
          <Composer code={code} data={data} send={send} />
        ) : (
          <p className="text-sm text-text-2">Only the host can write notes right now.</p>
        )}
      </div>
    </>
  );
}

/** On the meeting's page: the plan before it, and everything written since, newest day first. */
export function PageNotebook({ code, initial }: { code: string; initial: NotebookData }) {
  const { data: now, error, send, url } = useNotebook(code, initial);
  const data = now ?? initial;
  // The Back button shows this page as it was when it was left.
  const latest = useRef(send);
  useEffect(() => {
    void latest.current("GET");
  }, []);
  const planned = data.days.find((d) => d.day === data.planDay);
  const open = stillOpen(data);
  const written = data.days.filter(
    (d) => d.notes.length || d.todos.length || (d.plan && d.day !== data.planDay),
  );
  const planVisible = (data.isMod && data.mayWrite) || Boolean(planned?.plan);
  if (!planVisible && !written.length && !data.mayWrite) return null;
  return (
    <>
      {planVisible ? (
        <Plan
          key={data.planDay}
          url={url}
          day={data.planDay}
          plan={planned?.plan ?? ""}
          edit={data.isMod && data.mayWrite}
          me={data.me}
          page
          onSaved={() => void send("GET")}
        />
      ) : null}
      {written.length || data.mayWrite ? (
        <section aria-labelledby="notes-h">
          <h2 id="notes-h" className="text-lg font-semibold tracking-tight">
            Notes and to-dos
          </h2>
          {open.length > 0 ? (
            <div className="mt-3 rounded-lg bg-surface px-4 pt-3 pb-1">
              <h3 className="text-sm font-semibold text-text-2">Still open from before</h3>
              <Todos todos={open} send={send} />
            </div>
          ) : null}
          {data.mayWrite ? (
            <div className="mt-4">
              <Problem error={error} />
              <Composer code={code} data={data} send={send} />
            </div>
          ) : (
            <Problem error={error} />
          )}
          <div className="mt-6 space-y-8">
            {written.map((d) => (
              <div key={d.day} id={`day-${d.day}`} className="scroll-mt-20">
                <h3 className="mb-1 font-semibold">{capital(say(d.day))}</h3>
                {d.plan && d.day !== data.planDay ? <PlanLines plan={d.plan} /> : null}
                <Entries day={d} send={send} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Unfinished to-dos from earlier days: what a repeating meeting would otherwise forget. */
function stillOpen(data: NotebookData): NotebookTodo[] {
  return data.days
    .filter((d) => d.day < data.day)
    .flatMap((d) => d.todos)
    .filter((t) => !t.done && !t.declined);
}

function Problem({ error }: { error: string | null }) {
  return (
    <p role="status" className={cn("text-sm font-medium text-danger", error && "mb-2")}>
      {error}
    </p>
  );
}

function PlanLines({ plan }: { plan: string }) {
  const lines = plan
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
  return (
    <ol className="space-y-1.5">
      {lines.map((l, i) => (
        <li key={i} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2">
          <span aria-hidden="true" className="text-text-2 tabular-nums">
            {i + 1}
          </span>
          <span className="wrap-anywhere">{l}</span>
        </li>
      ))}
    </ol>
  );
}

function Plan({
  url,
  day,
  plan,
  edit,
  me,
  page = false,
  onSaved,
}: {
  url: string;
  day: string;
  plan: string;
  edit: boolean;
  me: string;
  page?: boolean;
  onSaved: () => void;
}) {
  const id = useId();
  const [writing, setWriting] = useState(false);
  const Title = page ? "h2" : "h3";
  return (
    <section aria-labelledby={`${id}-h`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <Title
          id={`${id}-h`}
          className={
            page ? "text-lg font-semibold tracking-tight" : "text-sm font-semibold text-text-2"
          }
        >
          {page ? `Plan for ${say(day)}` : "Plan"}
        </Title>
        {edit && !writing && plan ? (
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="rounded-sm px-1 text-sm font-medium text-accent hover:underline"
          >
            Change
          </button>
        ) : null}
      </div>
      {edit && page && !plan && !writing ? (
        <button
          type="button"
          onClick={() => setWriting(true)}
          className={cn(buttonVariants({ variant: "secondary" }), "min-h-11")}
        >
          <AppIcon name="plus" size={18} />
          Add a plan
        </button>
      ) : edit && (writing || !plan) ? (
        <PlanBox
          labelledBy={`${id}-h`}
          url={url}
          day={day}
          plan={plan}
          me={me}
          page={page}
          focus={writing}
          onStart={() => setWriting(true)}
          onDone={() => {
            setWriting(false);
            onSaved();
          }}
        />
      ) : (
        <PlanLines plan={plan} />
      )}
    </section>
  );
}

/** The plan while it is being written. It reads the newest version first and never saves over one. */
function PlanBox({
  labelledBy,
  url,
  day,
  plan,
  me,
  page,
  focus,
  onStart,
  onDone,
}: {
  labelledBy: string;
  url: string;
  day: string;
  plan: string;
  me: string;
  page: boolean;
  focus: boolean;
  /** From here on the box stays, whatever others write meanwhile. */
  onStart: () => void;
  onDone: () => void;
}) {
  const { value, state, other, draft } = useDraft<{ plan: string; day: string }>({
    url,
    readUrl: `${url}?plan=${day}`,
    owner: me,
    initial: { plan, day },
  });
  return (
    <div
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        void draft.flush().then(() => {
          if (draft.safe) onDone();
        });
      }}
      className="space-y-2"
    >
      {other ? <OtherWords words={other.plan} onChoose={(which) => draft.choose(which)} /> : null}
      <textarea
        data-kept
        aria-labelledby={labelledBy}
        value={value.plan}
        autoFocus={focus}
        onFocus={onStart}
        onChange={(e) => draft.set({ plan: e.target.value, day })}
        rows={page ? 4 : 3}
        maxLength={2000}
        placeholder={"What do you want to get through?\nOne point on each line."}
        className={cn(field, "field-sizing-content block min-h-24 py-2.5")}
      />
      {state === "signed_out" ? <SignedOut /> : null}
      <p role="status" className="text-sm text-text-2 empty:hidden">
        {state === "saved" && page
          ? "Saved. The people you invited can see it."
          : state === "refused"
            ? "Not saved. Open this page again and try once more."
            : state === "signed_out"
              ? ""
              : saveText(state)}
      </p>
    </div>
  );
}

function Entries({ day, send }: { day: NotebookDay | undefined; send: Send }) {
  if (!day) return null;
  return (
    <div className="space-y-4">
      {day.notes.length > 0 ? (
        <ul className="space-y-2.5">
          {day.notes.map((n) => (
            <li key={n.id} className="group flex items-start gap-2">
              <p className="min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap">
                {n.text} <span className="text-sm text-text-2">{n.by}</span>
              </p>
              {n.mayDelete ? (
                <Remove
                  what={`note: ${n.text}`}
                  onPress={() => void send("DELETE", { kind: "note", id: n.id })}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {day.todos.length > 0 ? <Todos todos={day.todos} send={send} /> : null}
    </div>
  );
}

function Remove({ what, onPress }: { what: string; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Delete ${what}`}
      onClick={onPress}
      className="-my-1.5 grid size-9 shrink-0 place-items-center rounded-md text-text-2 hover:bg-surface hover:text-danger focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
    >
      <AppIcon name="trash" size={18} />
    </button>
  );
}

function Todos({ todos, send }: { todos: NotebookTodo[]; send: Send }) {
  return (
    <ul>
      {todos.map((t) => (
        <li key={t.id} className="group flex min-h-11 items-start gap-1 py-1">
          <label
            className={cn(
              "flex min-w-0 flex-1 items-start gap-3 py-1",
              t.mayTick && "cursor-pointer",
            )}
          >
            <input
              type="checkbox"
              checked={t.done}
              disabled={!t.mayTick}
              onChange={(e) => void send("PATCH", { todo: t.id, done: e.target.checked })}
              className="mt-0.5 size-5 shrink-0 accent-accent"
            />
            <span className="min-w-0 flex-1">
              <span className={cn("block wrap-anywhere", t.done && "text-text-2 line-through")}>
                {t.text}
              </span>
              <span className="block text-sm text-text-2">
                {t.declined ? (
                  <span className="font-medium text-danger">{t.owner} said no to this</span>
                ) : (
                  <>
                    {t.mine ? "You" : t.owner}
                    {t.dueOn ? <DueDay day={t.dueOn} done={t.done} /> : null}
                  </>
                )}
              </span>
            </span>
          </label>
          {t.mayDecline ? (
            <button
              type="button"
              className="h-9 rounded-md px-2 text-sm font-medium text-text-2 hover:bg-surface"
              onClick={async () => {
                const res = await fetch("/api/me/todos", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: t.id, action: "decline" }),
                }).catch(() => null);
                if (res?.ok) void send("GET");
              }}
            >
              Not me<span className="sr-only">: {t.text}</span>
            </button>
          ) : t.mayDelete ? (
            <span className="pt-1">
              <Remove
                what={`to-do: ${t.text}`}
                onPress={() => void send("DELETE", { kind: "todo", id: t.id })}
              />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function DueDay({ day, done }: { day: string; done: boolean }) {
  const late = !done && day < localNow().date;
  return (
    <span className={cn(late && "font-medium text-danger")} suppressHydrationWarning>
      , {late ? `was due ${say(day)}` : `by ${say(day)}`}
    </span>
  );
}

/**
 * One line for everything. "Maya will bring the slides by Friday" is heard as a to-do for Maya;
 * the choice stays visible, so a wrong guess costs one press.
 */
function Composer({ code, data, send }: { code: string; data: NotebookData; send: Send }) {
  const id = useId();
  const [line, setLine] = useUnsent(`${data.me}:note:${code}`);
  const [busy, setBusy] = useState(false);
  /** What the person picked by hand wins over what was heard. */
  const [kind, setKind] = useState<"note" | "todo" | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const heard = todoFrom(line, data.people, data.me, localNow());
  const tail = dueIn(line, localNow());
  const mode = kind ?? (heard ? "todo" : "note");
  const ownerId = who ?? heard?.ownerId ?? data.me;
  const dueOn = due ?? heard?.dueOn ?? tail.dueOn ?? "";
  // The day leaves the sentence only when the to-do keeps the day that was said.
  const text = heard ? heard.text : tail.dueOn && due === null ? capital(tail.text) : line.trim();

  const tooLong = mode === "todo" && text.length > 200;

  async function add() {
    if (!line.trim() || busy || tooLong) return;
    setBusy(true);
    const ok = await send(
      "POST",
      mode === "note"
        ? { kind: "note", text: line.trim() }
        : { kind: "todo", text, ownerId, dueOn: dueOn || null },
    );
    setBusy(false);
    if (!ok) return;
    // What was picked stays picked: several to-dos often come one after another.
    setLine("");
    setWho(null);
    setDue(null);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
      className="space-y-2.5"
    >
      <label htmlFor={`${id}-line`} className="sr-only">
        Write a note or a to-do
      </label>
      <textarea
        data-kept
        id={`${id}-line`}
        value={line}
        onChange={(e) => setLine(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void add();
          }
        }}
        rows={1}
        maxLength={1000}
        placeholder={
          data.people[1]
            ? `Try "${firstName(data.people[1].name)} will send the notes by Friday"`
            : 'Try "I will send the notes by Friday"'
        }
        className={cn(field, "field-sizing-content block max-h-40 min-h-11 resize-none py-2.5")}
      />
      {mode === "todo" && line.trim() ? (
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-sm font-medium">
            Who
            <select
              value={ownerId}
              onChange={(e) => setWho(e.target.value)}
              className={cn(field, "mt-1 h-11 font-normal")}
            >
              {data.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === data.me ? "Me" : p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            By (optional)
            <input
              type="date"
              value={dueOn}
              min={localNow().date}
              onChange={(e) => setDue(e.target.value)}
              className={cn(field, "mt-1 h-11 font-normal")}
              suppressHydrationWarning
            />
          </label>
        </div>
      ) : null}
      <p role="status" className="text-sm text-text-2 empty:hidden">
        {tooLong ? "A to-do has room for 200 letters. Make it shorter, or add it as a note." : ""}
      </p>
      <div className="flex items-center justify-between gap-3">
        <div role="group" aria-label="What this is" className="flex gap-1">
          {(["note", "todo"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={mode === k}
              onClick={() => setKind(k)}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "h-11 px-3.5",
                mode === k ? "bg-accent-subtle text-accent hover:bg-accent-subtle" : "text-text-2",
              )}
            >
              {k === "note" ? "Note" : "To-do"}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={busy || tooLong || !line.trim()} className="min-h-11">
          Add
        </Button>
      </div>
    </form>
  );
}
