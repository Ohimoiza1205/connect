"use client";
import { isPlainEnter } from "@/lib/enter-key";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { pressedCall } from "@/lib/call-intent";
import { cn } from "@/lib/cn";
import { handOver, planFrom, type Plan } from "@/lib/plan-line";
import { newBoard } from "@/server/actions/boards";
import { startCallAction } from "@/server/actions/calls";
import { startInstantMeeting } from "@/server/actions/meetings";
import { startConversationAction } from "@/server/actions/messages";
import type { Hit } from "@/server/search/rank";
import { Avatar, ClassTile } from "./avatar";
import { steady } from "@/lib/steady";
import { AppIcon, type AppIconName } from "./icons";

const messageSomeone = steady(startConversationAction);

type Row = {
  key: string;
  group: string;
  icon: ReactNode;
  title: string;
  detail?: string;
  run: () => void | Promise<unknown>;
};

const GROUPS: Record<Hit["kind"], string> = {
  person: "People",
  class: "Classes",
  meeting: "Meetings",
  note: "Meeting notes",
  assignment: "Classwork",
  material: "Classwork",
  board: "Whiteboards",
  message: "Messages",
};
const ICONS: Record<Exclude<Hit["kind"], "person" | "class">, AppIconName> = {
  meeting: "meetings",
  note: "work",
  assignment: "work",
  material: "attach",
  board: "boards",
  message: "messages",
};

/** Pages of the app, with the words people look for them by. */
const PAGES: { href: string; title: string; words: string; icon: AppIconName }[] = [
  { href: "/meetings/new", title: "Schedule a meeting", words: "plan invite", icon: "calendar" },
  { href: "/classes/new", title: "Create a class", words: "teach course new", icon: "classes" },
  { href: "/classes/join", title: "Join a class", words: "code", icon: "classes" },
  { href: "/calendar", title: "Calendar", words: "week schedule due", icon: "calendar" },
  { href: "/notifications", title: "Notifications", words: "alerts news", icon: "bell" },
  {
    href: "/settings/profile",
    title: "Your name and time zone",
    words: "profile settings account",
    icon: "settings",
  },
  {
    href: "/settings/appearance",
    title: "Text size, light or dark",
    words: "letters larger bigger font appearance theme mode settings colour color",
    icon: "settings",
  },
  {
    href: "/settings/notifications",
    title: "Email notifications",
    words: "settings unsubscribe stop",
    icon: "settings",
  },
  {
    href: "/settings/security",
    title: "Sign-in and devices",
    words: "security sessions sign out settings",
    icon: "settings",
  },
  {
    href: "/settings/privacy",
    title: "Your data, blocked people and deleting your account",
    words: "privacy download export delete account block settings",
    icon: "settings",
  },
];

const badge = (name: AppIconName) => (
  <span className="grid size-9 place-items-center rounded-full bg-surface text-text-2">
    <AppIcon name={name} size={18} />
  </span>
);

function whenOf(plan: Plan): string {
  // The date and time are already the person's own, so they are formatted as they are.
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(`${plan.date}T${plan.time}:00Z`));
}

/** The search button in the top bar, also Ctrl+K anywhere in the app. */
export function Search({ timeZone }: { timeZone: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K"
        className="inline-flex h-11 items-center gap-2.5 rounded-full px-3 text-text-2 hover:bg-surface hover:text-text lg:w-104 lg:bg-bg lg:px-4 lg:hover:bg-bg"
      >
        <AppIcon name="search" size={20} />
        <span className="sr-only lg:not-sr-only lg:flex-1 lg:text-left">Search</span>
        <kbd aria-hidden="true" className="hidden font-sans text-sm text-muted lg:inline">
          Ctrl K
        </kbd>
      </button>
      {open ? (
        <Finder
          timeZone={timeZone}
          close={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/**
 * One box for everything: finds people, meetings, classes, classwork, whiteboards, messages and
 * settings, joins a meeting from its code, and turns "Algebra tomorrow 4pm with Maya" into a
 * meeting ready to save.
 */
function Finder({ timeZone, close }: { timeZone: string; close: () => void }) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; hits: Hit[] }>({ q: "", hits: [] });
  const [problem, setProblem] = useState("");
  const [at, setAt] = useState(0);
  useEffect(() => dialog.current?.showModal(), []);

  const typed = text.replace(/\s+/g, " ").trim();
  // "call maya" and "message maya" name what to do with the person.
  const verb = /^(call|ring|message|write to|text) (.+)$/i.exec(typed);
  const calling = verb ? /^(call|ring)$/i.test(verb[1]!) : false;
  const person = verb?.[2];
  const q = typed;

  useEffect(() => {
    if (q.length < 2 || q.length > 60) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/me/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q, person }),
          signal: stop.signal,
        });
        if (!res.ok) {
          setProblem(
            res.status === 429
              ? "Too many searches. Try again in a few minutes."
              : "Search is not answering. Try again.",
          );
          return;
        }
        const { hits } = (await res.json()) as { hits: Hit[] };
        setProblem("");
        setFound({ q, hits });
        setAt(0);
      } catch {
        if (!stop.signal.aborted) setProblem("Search needs a connection. Try again.");
      }
    }, 160);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [q, person]);

  const go = (href: string) => () => {
    close();
    router.push(href);
  };
  const [going, setGoing] = useState(false);
  const act = (action: () => Promise<unknown>) => () => {
    if (going) return;
    setGoing(true);
    startTransition(async () => {
      try {
        await action();
      } catch (error) {
        setGoing(false);
        try {
          // Going to another page is how these actions end.
          unstable_rethrow(error);
        } catch (elsewhere) {
          close();
          throw elsewhere;
        }
        setProblem("Something went wrong. Check your connection and try again.");
        return;
      }
      setGoing(false);
      close();
    });
  };

  const rows: Row[] = [];
  const code = /\/m\/([a-z-]{12})/.exec(typed.toLowerCase())?.[1] ?? typed.toLowerCase();
  if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) {
    rows.push({
      key: "join",
      group: "Do",
      icon: badge("meetings"),
      title: `Join meeting ${code}`,
      run: go(`/m/${code}`),
    });
  }
  const plan = typed.length > 3 ? planFrom(typed, clock(timeZone)) : null;
  const planRow: Row | null = plan && {
    key: "plan",
    group: "Do",
    icon: badge("calendar"),
    title: `Schedule ${plan.title || "a meeting"}`,
    detail: [whenOf(plan), plan.who.length ? `with ${plan.who.join(", ")}` : null]
      .filter(Boolean)
      .join(", "),
    run: () => {
      handOver(plan);
      close();
      router.push("/meetings/new");
    },
  };
  if (planRow && plan?.sure) rows.push(planRow);
  // While the next answer is on its way, what still fits stays in place.
  const hits =
    q.length < 2
      ? []
      : found.q === q
        ? found.hits
        : found.hits.filter((h) => h.title.toLowerCase().includes((person ?? q).toLowerCase()));
  for (const h of hits) {
    rows.push({
      key: `${h.kind}-${h.id}`,
      group: GROUPS[h.kind],
      icon:
        h.kind === "person" ? (
          <Avatar id={h.id} name={h.title} size={36} />
        ) : h.kind === "class" ? (
          <ClassTile id={h.id} name={h.title} size={36} />
        ) : (
          badge(ICONS[h.kind])
        ),
      title: h.kind === "person" && verb ? `${calling ? "Call" : "Message"} ${h.title}` : h.title,
      detail: h.detail,
      run:
        h.kind !== "person"
          ? go(h.href)
          : calling
            ? act(() => {
                pressedCall(true);
                return startCallAction(h.id);
              })
            : async () => {
                const data = new FormData();
                data.set("to", h.id);
                const r = await messageSomeone({}, data);
                if (r?.error) setProblem(r.error);
                else close();
              },
    });
  }
  const words = typed
    .toLowerCase()
    .split(" ")
    .filter((w) => w && !/^(a|an|the|my|to)$/.test(w));
  const matches = (hay: string) =>
    (words.length > 0 || typed === "") &&
    words.every((w) =>
      hay
        .toLowerCase()
        .split(/[^a-z]+/)
        .some((x) => x.startsWith(w)),
    );
  if (matches("start new meeting now instant video call")) {
    rows.push({
      key: "now",
      group: "Do",
      icon: badge("meetings"),
      title: "Start a meeting now",
      run: act(startInstantMeeting),
    });
  }
  const quick = typed === "";
  for (const p of PAGES) {
    if (quick ? p.href !== "/meetings/new" : !matches(`${p.title} ${p.words}`)) continue;
    rows.push({
      key: p.href,
      group: quick ? "Do" : "Go to",
      icon: badge(p.icon),
      title: p.title,
      run: go(p.href),
    });
  }
  if (matches("new whiteboard board draw")) {
    rows.push({
      key: "board",
      group: "Do",
      icon: badge("boards"),
      title: "New whiteboard",
      run: act(newBoard),
    });
  }
  if (planRow && !plan?.sure) rows.push(planRow);

  const current = Math.min(at, rows.length - 1);
  const waiting = q.length >= 2 && q.length <= 60 && found.q !== q && !problem;

  function step(by: number) {
    const next = (current + by + rows.length) % rows.length;
    setAt(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-raised p-0 text-text backdrop:bg-black/25 sm:mx-auto sm:mt-[12vh] sm:h-fit sm:max-h-[70vh] sm:max-w-xl sm:rounded-xl sm:border sm:border-border sm:shadow-[0_16px_60px_rgba(20,23,28,0.2)]"
    >
      <div className="flex h-full flex-col sm:max-h-[70vh]">
        <div className="flex items-center gap-2 border-b border-border-subtle pr-2 pl-4">
          <AppIcon name="search" size={20} className="shrink-0 text-muted" />
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-label="Search or say what to do"
            aria-expanded={rows.length > 0}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={rows.length > 0 ? `${id}-${current}` : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={200}
            value={text}
            placeholder="Search, or type: Algebra tomorrow 4pm"
            onChange={(e) => {
              setText(e.target.value);
              setAt(0);
            }}
            onKeyDown={(e) => {
              if (rows.length === 0) return;
              if (e.key === "ArrowDown") step(1);
              else if (e.key === "ArrowUp") step(-1);
              else if (isPlainEnter(e)) {
                void rows[current]?.run();
              } else return;
              e.preventDefault();
            }}
            className="h-15 min-w-0 flex-1 bg-transparent text-lg outline-none"
          />
          <button
            type="button"
            onClick={close}
            className="h-11 shrink-0 rounded-md px-3 font-medium text-text-2 hover:bg-surface"
          >
            Close
          </button>
        </div>
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label="Results"
          className="min-h-0 flex-1 overflow-y-auto p-2 sm:min-h-[22rem]"
        >
          {rows.map((r, i) => (
            <div key={r.key} role="presentation">
              {r.group !== rows[i - 1]?.group ? (
                <p role="presentation" className="px-3 pt-3 pb-1 text-sm text-muted">
                  {r.group}
                </p>
              ) : null}
              <div
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === current}
                onPointerMove={() => setAt(i)}
                // The box keeps the focus, so typing can go on.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => void r.run()}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5",
                  i === current && "bg-accent-subtle",
                )}
              >
                {r.icon}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.title}</span>
                  {r.detail ? (
                    <span className="block truncate text-sm text-text-2">{r.detail}</span>
                  ) : null}
                </span>
              </div>
            </div>
          ))}
        </div>
        <p role="status" className="px-5 pb-4 text-text-2 empty:hidden">
          {problem ||
            (!waiting && !quick && rows.length === 0 ? `Nothing found for "${typed}".` : "")}
        </p>
      </div>
    </dialog>
  );
}

/** The day and time now where the person is. */
function clock(timeZone: string): { date: string; time: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
