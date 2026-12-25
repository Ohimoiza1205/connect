"use client";
import { isPlainEnter } from "@/lib/enter-key";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { firstName } from "@/lib/names";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { TextInput } from "@/components/auth/parts";
import type { FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";
import { VoiceNote, VoiceRecorder } from "./voice";
import { Waiting, type WaitingMessage } from "./waiting";
import { cn } from "@/lib/cn";
import { useUnsent } from "@/lib/unsent";
import { REACTIONS } from "@/lib/reactions";
import { VOICE_WORDS } from "@/lib/voice";
import { linkify } from "@/lib/linkify";

export type ThreadMessage = {
  id: string;
  mine: boolean;
  body: string | null;
  deleted: boolean;
  day: string;
  time: string;
  at: number;
  file: { id: string; name: string; size: string; image: boolean } | null;
  /** The length of a voice message. */
  voice?: number | null;
  /** The message this one answers. */
  answers?: Quote | null;
  /** The emoji people put on it, by their place in REACTIONS. */
  reactions?: { mine: number | null; theirs: number | null };
  /** Set when this line is a call, not a message. */
  call?: { text: string; missed: boolean };
  /** Still on its way to the server. */
  sending?: boolean;
};

export type Quote = { id: string; mine: boolean; text: string };

const MAX_LETTERS = 4000;

type Send = (prev: FormResult, fd: FormData) => Promise<FormResult>;

/** One conversation (COM-03, COM-04): messages, and a box to write in that is always in reach. */
export function Thread({
  me,
  other,
  messages,
  send,
  remove,
  react,
  waiting,
  actOnWaiting,
  uploadUrl,
  maxMb,
  accept,
  unreadId,
  markRead,
  earlier,
  closed,
  callButton,
  safety,
}: {
  me: string;
  other: { id: string; name: string };
  messages: ThreadMessage[];
  send: Send;
  remove: (messageId: string) => Promise<void>;
  react: (messageId: string, emoji: number | null) => Promise<FormResult>;
  /** What this person wrote to be sent later. */
  waiting: WaitingMessage[];
  actOnWaiting: (id: string, what: "send" | "drop") => Promise<FormResult>;
  uploadUrl: string;
  maxMb: number;
  accept: string;
  /** The newest message the person has not seen yet. */
  unreadId: string | null;
  markRead: () => Promise<void>;
  /** Where the messages from before these are. */
  earlier: string | null;
  /** Why nothing can be sent, when that is so. */
  closed: ReactNode;
  callButton: ReactNode;
  safety: ReactNode;
}) {
  const [shown, addShown] = useOptimistic(messages, (now, m: ThreadMessage) => [...now, m]);
  const scroller = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const newest = shown.at(-1)?.id;
  const lastMine = shown.findLast((m) => m.mine && !m.call)?.id;
  const box = useRef<{ put: (text: string) => void; focus: () => void }>(null);
  const [answering, setAnswering] = useState<Quote | null>(null);

  // What just came in, for a screen reader. Nothing is said about what was already there.
  const latest = shown.at(-1);
  const [heard, setHeard] = useState<{ id: string | undefined; text: string }>({
    id: newest,
    text: "",
  });
  if (heard.id !== newest) {
    setHeard({
      id: newest,
      text:
        latest && !latest.mine && !latest.deleted && !latest.call
          ? `New from ${other.name}: ${latest.body || latest.file?.name || ""}`
          : "",
    });
  }

  // Read means seen: wait until the page is in front of the person.
  const reading = useRef<string | null>(null);
  useEffect(() => {
    const seen = () => {
      if (!unreadId || reading.current === unreadId || document.visibilityState !== "visible")
        return;
      reading.current = unreadId;
      startTransition(() =>
        markRead().catch(() => {
          reading.current = null; // Tried again with the next refresh.
        }),
      );
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [unreadId, markRead]);

  // Stay at the newest message unless the person scrolled up to read.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [newest]);

  const jumpTo = (id: string) =>
    scroller.current?.querySelector(`[data-message="${id}"]`)?.scrollIntoView({ block: "center" });

  return (
    <div className="flex h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] flex-col max-lg:-mb-28 lg:h-full">
      <header className="flex items-center gap-2.5 border-b tight:flex-wrap border-border-subtle pb-3">
        <Link
          href="/messages"
          aria-label="All messages"
          className="-ml-2 grid size-11 place-items-center rounded-md text-text-2 hover:bg-surface lg:hidden"
        >
          <AppIcon name="chevronLeft" size={24} />
        </Link>
        <Avatar id={other.id} name={other.name} size={40} className="max-sm:hidden" />
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight tight:order-last tight:basis-full tight:whitespace-normal">
          {other.name}
        </h1>
        {callButton}
        {safety}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        tabIndex={0}
        role="region"
        aria-label="Messages"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 pr-1 -outline-offset-2"
      >
        {shown.length === 0 ? (
          <p className="text-text-2">No messages yet. Say hello.</p>
        ) : (
          <ol className="flex min-h-full flex-col justify-end">
            {earlier ? (
              <li className="text-center">
                <Link
                  href={earlier}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
                >
                  Earlier messages
                </Link>
              </li>
            ) : null}
            {shown.map((m, i) => (
              <Bubble
                key={m.id}
                m={m}
                before={shown[i - 1]}
                after={shown[i + 1]}
                otherName={other.name}
                remove={remove}
                react={closed ? undefined : react}
                answer={
                  closed
                    ? undefined
                    : () => {
                        setAnswering({ id: m.id, mine: m.mine, text: wordsOf(m) });
                        box.current?.focus();
                      }
                }
                jump={jumpTo}
                takeBack={
                  m.id === lastMine && !closed ? (body) => box.current?.put(body) : undefined
                }
              />
            ))}
          </ol>
        )}
      </div>

      <p role="status" className="sr-only">
        {heard.text}
      </p>
      <Waiting rows={waiting} act={actOnWaiting} open={!closed} />
      {closed ? (
        <div className="border-t border-border-subtle py-4 text-text-2">{closed}</div>
      ) : (
        <Composer
          handle={box}
          send={send}
          uploadUrl={uploadUrl}
          maxMb={maxMb}
          accept={accept}
          name={other.name}
          unsentKey={`${me}:${uploadUrl}`}
          answering={answering}
          setAnswering={setAnswering}
          onSending={(m) => {
            atEnd.current = true;
            addShown(m);
          }}
        />
      )}
    </div>
  );
}

/** A message in a few words, to stand above its answer. */
const wordsOf = (m: ThreadMessage) =>
  m.deleted ? "Message deleted" : m.voice ? VOICE_WORDS : (m.body ?? m.file?.name ?? "");

/** Messages by the same person within five minutes read as one block. */
const together = (a: ThreadMessage | undefined, b: ThreadMessage) =>
  Boolean(
    a &&
    !a.call &&
    !b.call &&
    a.mine === b.mine &&
    a.day === b.day &&
    Math.abs(b.at - a.at) < 5 * 60_000,
  );

function Bubble({
  m,
  before,
  after,
  otherName,
  remove,
  react,
  answer,
  jump,
  takeBack,
}: {
  m: ThreadMessage;
  before: ThreadMessage | undefined;
  after: ThreadMessage | undefined;
  otherName: string;
  remove: (id: string) => Promise<void>;
  /** Left out when nothing can be sent. */
  react?: (id: string, emoji: number | null) => Promise<FormResult>;
  answer?: () => void;
  jump: (id: string) => void;
  /** For the newest message of one's own: its words go back into the box, to be put right. */
  takeBack?: (body: string) => void;
}) {
  const first = !together(before, m);
  const last = !after || !together(m, after);
  /** What can be done with it. On a touch screen, tapping the message opens this. */
  const [picked, setPicked] = useState(false);
  const [reactions, showReaction] = useOptimistic(
    m.reactions ?? { mine: null, theirs: null },
    (now, mine: number | null) => ({ ...now, mine }),
  );
  const [problem, setProblem] = useState<string | null>(null);
  const can = !m.deleted && !m.sending && !m.call && Boolean(react || (m.mine && !takeBack));
  const choose = (e: number) => {
    const next = reactions.mine === e ? null : e;
    setPicked(false);
    startTransition(async () => {
      showReaction(next);
      const r = await react!(m.id, next).catch(() => ({
        error: "Your reaction was not saved. Please try again.",
      }));
      setProblem(r?.error ?? null);
    });
  };
  const onIt = [
    { e: reactions.mine, who: "You" },
    { e: reactions.theirs, who: otherName },
  ].filter((r): r is { e: number; who: string } => r.e !== null && Boolean(REACTIONS[r.e]));
  const more = can ? (
    <button
      type="button"
      aria-label="Answer or react"
      title="Answer or react"
      aria-expanded={picked}
      onClick={() => setPicked((now) => !now)}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-md text-muted group-focus-within:opacity-100 hover:text-text [@media(hover:hover)]:group-hover:opacity-100",
        picked ? "opacity-100" : "opacity-0 [@media(hover:none)]:pointer-events-none",
      )}
    >
      <AppIcon name="more3" size={20} />
    </button>
  ) : null;
  return (
    <>
      {before?.day !== m.day ? (
        <li className="my-4 text-center text-sm font-medium text-muted">{m.day}</li>
      ) : null}
      {m.call ? (
        <li
          className={cn(
            "my-3 flex items-center justify-center gap-2 text-sm",
            m.call.missed ? "font-medium text-danger" : "text-text-2",
          )}
        >
          <AppIcon name="phone" size={16} />
          {m.call.text}, {m.time}
        </li>
      ) : (
        <li
          data-message={m.id}
          className={cn(
            "group flex items-end gap-2",
            m.mine ? "justify-end" : "justify-start",
            first ? "mt-3" : "mt-0.5",
          )}
        >
          {m.mine ? more : null}
          <div
            className={cn(
              "flex max-w-[78%] min-w-0 flex-col",
              m.mine ? "items-end" : "items-start",
            )}
          >
            {/* The button is always there for a keyboard and a screen reader. */}
            <div
              onClick={(e) => {
                if (!can || (e.target as Element).closest("a, button")) return;
                if (window.matchMedia("(hover: none)").matches) setPicked((now) => !now);
              }}
              className={cn(
                "min-w-0 rounded-2xl px-4 py-2.5",
                m.deleted
                  ? "border border-border-subtle text-muted italic"
                  : m.mine
                    ? "bg-accent text-on-accent"
                    : "bg-surface",
                last && (m.mine ? "rounded-br-md" : "rounded-bl-md"),
                m.sending && "opacity-60",
              )}
            >
              <span className="sr-only">{m.mine ? "You" : otherName}: </span>
              {m.deleted ? (
                "Message deleted"
              ) : (
                <>
                  {m.answers ? (
                    <button
                      type="button"
                      onClick={() => jump(m.answers!.id)}
                      className={cn(
                        "mb-1.5 block w-full rounded-lg px-3 py-1.5 text-left text-sm",
                        m.mine ? "bg-on-accent/15" : "bg-raised",
                      )}
                    >
                      <span className="sr-only">Answer to </span>
                      <span className="font-medium">{m.answers.mine ? "You" : otherName}</span>
                      <span className="line-clamp-2 wrap-anywhere">{m.answers.text}</span>
                    </button>
                  ) : null}
                  {m.file && m.voice ? (
                    <VoiceNote fileId={m.file.id} seconds={m.voice} mine={m.mine} />
                  ) : m.file ? (
                    <FileCard file={m.file} mine={m.mine} />
                  ) : null}
                  {m.body && !m.voice && m.body !== m.file?.name ? (
                    <p className="wrap-anywhere whitespace-pre-wrap">
                      {linkify(m.body).map((p, i) =>
                        p.href ? (
                          <a
                            key={i}
                            href={p.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            {p.text}
                          </a>
                        ) : (
                          p.text
                        ),
                      )}
                    </p>
                  ) : null}
                </>
              )}
            </div>
            {onIt.length > 0 ? (
              <ul className="relative z-1 -mt-1.5 mb-0.5 flex gap-1 px-2">
                {onIt.map((r) => (
                  <li
                    key={r.who}
                    title={`${r.who}: ${REACTIONS[r.e]![1]}`}
                    className="rounded-full border border-border-subtle bg-raised px-2 py-0.5"
                  >
                    <span aria-hidden="true">{REACTIONS[r.e]![0]}</span>
                    <span className="sr-only">
                      {r.who}: {REACTIONS[r.e]![1]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {problem ? (
              <p role="alert" className="mt-1 text-sm text-danger">
                {problem}
              </p>
            ) : null}
            {can && picked ? (
              <div
                role="group"
                aria-label="What to do with this message"
                className="mt-1.5 rounded-lg border border-border-subtle bg-raised px-1.5"
              >
                {react ? (
                  <div className="flex tight:flex-wrap">
                    {REACTIONS.map(([emoji, label], e) => (
                      <button
                        key={label}
                        type="button"
                        aria-label={label}
                        aria-pressed={reactions.mine === e}
                        onClick={() => choose(e)}
                        className={cn(
                          "grid h-11 min-w-9 flex-1 place-items-center rounded-md text-xl hover:bg-surface",
                          reactions.mine === e && "bg-accent-subtle",
                        )}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="flex">
                  {answer ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPicked(false);
                        answer();
                      }}
                      className="flex min-h-11 items-center gap-1.5 rounded-md px-2.5 font-medium hover:bg-surface"
                    >
                      <AppIcon name="reply" size={18} />
                      Answer
                    </button>
                  ) : null}
                  {m.mine && !takeBack ? (
                    <ConfirmDelete
                      action={remove.bind(null, m.id)}
                      label="Delete this message"
                      question={`Delete this message for you and ${firstName(otherName)}?`}
                      className="min-h-11 rounded-md px-2.5 font-medium text-danger hover:bg-surface"
                    >
                      Delete
                    </ConfirmDelete>
                  ) : null}
                </div>
              </div>
            ) : null}
            {last || takeBack ? (
              <div className="mt-1 flex items-center gap-3 px-1 text-xs text-muted">
                {m.sending ? "Sending" : m.time}
                {takeBack && !m.deleted && !m.sending ? (
                  <ConfirmDelete
                    action={async () => {
                      await remove(m.id);
                      if (m.body && !m.file) takeBack(m.body);
                    }}
                    label="Take back this message"
                    question="Take this message back?"
                    detail={
                      m.file
                        ? `It is gone for you and ${firstName(otherName)}.`
                        : `It is gone for you and ${firstName(otherName)}, and your words are in the box again.`
                    }
                    verb="Take back"
                    doing="Taking back"
                    failure="It was not taken back."
                    className="-my-3 min-h-11 text-sm font-medium text-text-2 hover:text-text hover:underline"
                  >
                    Take back
                  </ConfirmDelete>
                ) : null}
              </div>
            ) : null}
          </div>
          {m.mine ? null : more}
        </li>
      )}
    </>
  );
}

function FileCard({ file, mine }: { file: NonNullable<ThreadMessage["file"]>; mine: boolean }) {
  return (
    <a href={`/api/files/${file.id}`} className="block min-w-0">
      {file.image ? (
        // A private file behind a permission check, so the image optimiser cannot fetch it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/files/${file.id}`}
          alt=""
          loading="lazy"
          className="mb-1.5 max-h-64 w-auto max-w-full rounded-lg"
        />
      ) : null}
      <span className="font-medium wrap-anywhere underline">{file.name}</span>
      <span className={cn("text-sm", mine ? "opacity-85" : "text-muted")}> ({file.size})</span>
    </a>
  );
}

const side =
  "grid size-12 shrink-0 place-items-center rounded-lg text-text-2 tight:w-9 hover:bg-surface";

/** Tomorrow's date where this person is. */
function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Composer({
  handle,
  send,
  uploadUrl,
  maxMb,
  accept,
  name,
  unsentKey,
  answering,
  setAnswering,
  onSending,
}: {
  handle: Ref<{ put: (text: string) => void; focus: () => void }>;
  send: Send;
  uploadUrl: string;
  maxMb: number;
  accept: string;
  name: string;
  unsentKey: string;
  /** The message being answered. */
  answering: Quote | null;
  setAnswering: (q: Quote | null) => void;
  onSending: (m: ThreadMessage) => void;
}) {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useUnsent(unsentKey);
  useImperativeHandle(handle, () => ({
    put: (words) => {
      setText((now) => (now ? `${words}\n${now}` : words));
      box.current?.focus();
    },
    focus: () => box.current?.focus(),
  }));
  const [recording, setRecording] = useState(false);
  /** The day and time to send it, while that is being chosen. */
  const [later, setLater] = useState<{ date: string; time: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  /** Words that got no answer: sent again, they are the same message, not a second one. */
  const again = useRef<{ body: string; once: string } | null>(null);

  /** How many letters too many. A long text pasted in is never cut without a word. */
  const over = text.trim().length - MAX_LETTERS;

  // The box grows with the message, up to about six lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 168)}px`;
  }, [text]);

  function submit() {
    const body = text.trim();
    if (!body) return;
    if (over > 0) return;
    const wait = later;
    const quote = answering;
    setText("");
    setLater(null);
    setAnswering(null);
    setProblem(null);
    const once = again.current?.body === body ? again.current.once : crypto.randomUUID();
    again.current = null;
    startTransition(async () => {
      if (!wait)
        onSending({
          id: crypto.randomUUID(),
          mine: true,
          body,
          deleted: false,
          day: "Today",
          time: "",
          at: Date.now(),
          file: null,
          answers: quote,
          sending: true,
        });
      const fd = new FormData();
      fd.set("body", body);
      fd.set("once", once);
      if (quote && !wait) fd.set("replyTo", quote.id);
      if (wait) {
        fd.set("laterDate", wait.date);
        fd.set("laterTime", wait.time);
      }
      const r = await send({}, fd).catch(() => ({
        error: "We could not tell if this was sent. Press Send again: it will not arrive twice.",
      }));
      if (r.error) {
        again.current = { body, once };
        // Nothing is lost: the words go back in the box.
        startTransition(() => {
          setProblem(r.error ?? null);
          setLater(wait);
          setAnswering(quote);
          setText((now) => (now ? `${body}\n${now}` : body));
        });
      }
    });
    box.current?.focus();
  }

  async function upload(file: File | undefined) {
    if (!file || uploading) return;
    if (file.size > maxMb * 1024 * 1024) {
      setProblem(`That file is larger than ${maxMb} MB.`);
      return;
    }
    setProblem(null);
    setUploading(file.name);
    const fd = new FormData();
    fd.set("file", file);
    if (answering) fd.set("replyTo", answering.id);
    const res = await fetch(uploadUrl, { method: "POST", body: fd }).catch(() => null);
    const answer = (await res?.json().catch(() => null)) as { error?: string } | null;
    setUploading(null);
    if (!res?.ok) setProblem(answer?.error ?? "The file could not be sent. Please try again.");
    else {
      setAnswering(null);
      router.refresh();
    }
  }

  async function sendVoice({ blob, seconds }: { blob: Blob; seconds: number }) {
    const fd = new FormData();
    fd.set("file", blob, "voice");
    fd.set("seconds", String(seconds));
    if (answering) fd.set("replyTo", answering.id);
    const res = await fetch(`${uploadUrl}?voice=1`, { method: "POST", body: fd }).catch(() => null);
    const answer = (await res?.json().catch(() => null)) as { error?: string } | null;
    if (!res?.ok) return answer?.error ?? "It could not be sent. Please try again.";
    setAnswering(null);
    startTransition(() => router.refresh());
    return null;
  }

  return (
    <form
      className="border-t border-border-subtle py-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        const file = e.dataTransfer.files[0];
        if (!file) return;
        e.preventDefault();
        void upload(file);
      }}
    >
      {problem ? (
        <p role="alert" className="mb-2 text-sm text-danger">
          {problem}
        </p>
      ) : null}
      {over > 0 ? (
        <p role="alert" className="mb-2 text-sm text-danger">
          This is {over} {over === 1 ? "letter" : "letters"} too long for one message. Send it in
          parts, or as a file.
        </p>
      ) : null}
      <p role="status" className="mb-2 truncate text-sm text-text-2 empty:hidden">
        {uploading ? `Sending ${uploading}` : ""}
      </p>
      {answering ? (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-surface pl-3 text-sm">
          <p className="min-w-0 flex-1 truncate">
            <span className="font-medium">
              Answer to {answering.mine ? "your message" : firstName(name)}:
            </span>{" "}
            <span className="text-text-2">{answering.text}</span>
          </p>
          <button
            type="button"
            aria-label="Do not answer this message"
            onClick={() => setAnswering(null)}
            className="grid size-11 shrink-0 place-items-center text-text-2 hover:text-text"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>
      ) : null}
      {later ? (
        <div
          role="group"
          aria-label="Send later"
          className="mb-2 flex flex-wrap items-center gap-2"
        >
          <TextInput
            data-kept
            type="date"
            aria-label="Day"
            required
            value={later.date}
            onChange={(e) => setLater({ ...later, date: e.target.value })}
            className="w-44"
          />
          <TextInput
            data-kept
            type="time"
            aria-label="At"
            required
            value={later.time}
            onChange={(e) => setLater({ ...later, time: e.target.value })}
            className="w-38"
          />
          <button
            type="button"
            onClick={() => setLater(null)}
            className="min-h-11 px-2 text-text-2 hover:text-text"
          >
            Not later
          </button>
        </div>
      ) : null}
      {recording ? (
        <VoiceRecorder
          send={sendVoice}
          done={(wrong) => {
            setRecording(false);
            setProblem(wrong);
            requestAnimationFrame(() => box.current?.focus());
          }}
        />
      ) : null}
      <div className={cn("flex items-end gap-2 max-sm:gap-1", recording && "hidden")}>
        <label
          title={`Send a file (up to ${maxMb} MB)`}
          className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-lg text-text-2 tight:-ml-2 tight:w-9 focus-within:outline-2 focus-within:outline-accent hover:bg-surface"
        >
          <span className="sr-only">Send a file</span>
          <AppIcon name="attach" size={24} />
          <input
            id="dm-file"
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <label htmlFor="dm-body" className="sr-only">
          Message
        </label>
        <textarea
          data-kept
          ref={box}
          id="dm-body"
          rows={1}
          placeholder={`Write to ${firstName(name)}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="send"
          className="min-h-12 min-w-0 flex-1 resize-none rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
          onPaste={(e) => {
            const file = e.clipboardData.files[0];
            if (!file) return;
            e.preventDefault();
            void upload(file);
          }}
          onKeyDown={(e) => {
            if (isPlainEnter(e)) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {/* With words in the box this is the clock, without them the microphone. */}
        {text.trim() ? (
          <button
            key="later"
            type="button"
            aria-label="Send later"
            title="Send later"
            aria-pressed={later !== null}
            onClick={() => setLater((now) => (now ? null : { date: tomorrow(), time: "08:00" }))}
            className={cn(side, later && "bg-accent-subtle text-accent")}
          >
            <AppIcon name="clock" size={24} />
          </button>
        ) : (
          <button
            key="voice"
            type="button"
            aria-label="Record a voice message"
            title="Record a voice message"
            onClick={() => {
              setProblem(null);
              if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices)
                return setProblem("This browser cannot record sound.");
              setRecording(true);
            }}
            className={side}
          >
            <AppIcon name="mic" size={24} />
          </button>
        )}
        <Button type="submit" size="lg" className="shrink-0 px-4">
          <AppIcon name="send" />
          <span className="max-sm:sr-only">{later ? "Send then" : "Send"}</span>
        </Button>
      </div>
    </form>
  );
}
