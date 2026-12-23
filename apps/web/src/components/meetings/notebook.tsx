"use client";
import { useEffect, useId, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { dayWord } from "@/lib/relative-time";
import { dueIn, todoFrom } from "@/lib/todo-line";
import { saveText } from "@/lib/autosave";
import { useAutosave } from "@/lib/use-autosave";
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
            edit={data.isMod}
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
          <p className="text-[15px] text-text-2">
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
          <Composer data={data} send={send} />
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
  const planned = data.days.find((d) => d.day === data.planDay);
  const open = stillOpen(data);
  const written = data.days.filter(
    (d) => d.notes.length || d.todos.length || (d.plan && d.day !== data.planDay),
  );
  const planVisible = data.isMod || Boolean(planned?.plan);
  if (!planVisible && !written.length && !data.mayWrite) return null;
  return (
    <>
      {planVisible ? (
        <Plan
          key={data.planDay}
          url={url}
          day={data.planDay}
          plan={planned?.plan ?? ""}
          edit={data.isMod}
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
              <Composer data={data} send={send} />
            </div>
          ) : (
            <Problem error={error} />
          )}
          <div className="mt-6 space-y-8">
            {written.map((d) => (
              <div key={d.day}>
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
  page = false,
  onSaved,
}: {
  url: string;
  day: string;
  plan: string;
  edit: boolean;
  page?: boolean;
  onSaved: () => void;
}) {
  const id = useId();
  const [text, setText] = useState(plan);
  const [writing, setWriting] = useState(false);
  const save = useAutosave(url);
  const Title = page ? "h2" : "h3";
  // Someone else's words arrive while I am only reading.
  const shown = writing ? text : edit && save.state !== "idle" ? text : plan;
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
        {edit && !writing && shown ? (
          <button
            type="button"
            onClick={() => {
              setText(shown);
              setWriting(true);
            }}
            className="rounded-sm px-1 text-sm font-medium text-accent hover:underline"
          >
            Change
          </button>
        ) : null}
      </div>
      {edit && (writing || !shown) ? (
        <>
          <textarea
            aria-labelledby={`${id}-h`}
            value={writing ? text : ""}
            onFocus={() => setWriting(true)}
            autoFocus={writing}
            onChange={(e) => {
              setText(e.target.value);
              save.change({ plan: e.target.value, day });
            }}
            onBlur={() => {
              void save.flush().then(onSaved);
              setWriting(false);
            }}
            rows={page ? 4 : 3}
            maxLength={2000}
            placeholder={"What do you want to get through?\nOne point on each line."}
            className={cn(field, "field-sizing-content block min-h-24 py-2.5")}
          />
          <p role="status" className="mt-1 text-sm text-text-2">
            {save.state === "saved" && page
              ? "Saved. The people you invited can see it."
              : save.state === "refused"
                ? "Not saved. Open this page again and try once more."
                : saveText(save.state)}
          </p>
        </>
      ) : (
        <PlanLines plan={shown} />
      )}
    </section>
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
function Composer({ data, send }: { data: NotebookData; send: Send }) {
  const id = useId();
  const [line, setLine] = useState("");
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

  async function add() {
    if (!line.trim() || busy) return;
    setBusy(true);
    const ok = await send(
      "POST",
      mode === "note"
        ? { kind: "note", text: line.trim() }
        : { kind: "todo", text: text.slice(0, 200), ownerId, dueOn: dueOn || null },
    );
    setBusy(false);
    if (!ok) return;
    setLine("");
    setKind(null);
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
            ? `Try "${data.people[1].name.split(" ")[0]} will send the notes by Friday"`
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
        <Button type="submit" disabled={busy || !line.trim()} className="h-11">
          Add
        </Button>
      </div>
    </form>
  );
}
