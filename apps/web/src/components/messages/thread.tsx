"use client";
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
import type { FormResult } from "@/components/classes/action-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useUnsent } from "@/lib/unsent";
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
  /** Set when this line is a call, not a message. */
  call?: { text: string; missed: boolean };
  /** Still on its way to the server. */
  sending?: boolean;
};

const MAX_LETTERS = 4000;

type Send = (prev: FormResult, fd: FormData) => Promise<FormResult>;

/** One conversation (COM-03, COM-04): messages, and a box to write in that is always in reach. */
export function Thread({
  me,
  other,
  messages,
  send,
  remove,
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
  const box = useRef<{ put: (text: string) => void }>(null);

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
          onSending={(m) => {
            atEnd.current = true;
            addShown(m);
          }}
        />
      )}
    </div>
  );
}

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
  takeBack,
}: {
  m: ThreadMessage;
  before: ThreadMessage | undefined;
  after: ThreadMessage | undefined;
  otherName: string;
  remove: (id: string) => Promise<void>;
  /** For the newest message of one's own: its words go back into the box, to be put right. */
  takeBack?: (body: string) => void;
}) {
  const first = !together(before, m);
  const last = !after || !together(m, after);
  /** On a touch screen the bin comes out when the message is tapped, never by itself. */
  const [picked, setPicked] = useState(false);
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
          className={cn(
            "group flex items-end gap-2",
            m.mine ? "justify-end" : "justify-start",
            first ? "mt-3" : "mt-0.5",
          )}
        >
          {m.mine && !m.deleted && !m.sending && !takeBack ? (
            <div
              className={cn(
                "group-focus-within:visible group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100",
                picked ? "opacity-100" : "opacity-0 [@media(hover:none)]:pointer-events-none",
              )}
            >
              <ConfirmDelete
                action={remove.bind(null, m.id)}
                label="Delete this message"
                question={`Delete this message for you and ${firstName(otherName)}?`}
                className="grid size-11 place-items-center rounded-md text-muted hover:text-danger"
              >
                <AppIcon name="trash" size={18} />
              </ConfirmDelete>
            </div>
          ) : null}
          <div
            className={cn(
              "flex max-w-[78%] min-w-0 flex-col",
              m.mine ? "items-end" : "items-start",
            )}
          >
            {/* The bin is always there for a keyboard and a screen reader: this only shows it. */}
            <div
              onClick={() => setPicked((now) => !now)}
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
                  {m.file ? <FileCard file={m.file} mine={m.mine} /> : null}
                  {m.body && m.body !== m.file?.name ? (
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

function Composer({
  handle,
  send,
  uploadUrl,
  maxMb,
  accept,
  name,
  unsentKey,
  onSending,
}: {
  handle: Ref<{ put: (text: string) => void }>;
  send: Send;
  uploadUrl: string;
  maxMb: number;
  accept: string;
  name: string;
  unsentKey: string;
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
  }));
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
    setText("");
    setProblem(null);
    const once = again.current?.body === body ? again.current.once : crypto.randomUUID();
    again.current = null;
    startTransition(async () => {
      onSending({
        id: crypto.randomUUID(),
        mine: true,
        body,
        deleted: false,
        day: "Today",
        time: "",
        at: Date.now(),
        file: null,
        sending: true,
      });
      const fd = new FormData();
      fd.set("body", body);
      fd.set("once", once);
      const r = await send({}, fd).catch(() => ({
        error: "We could not tell if this was sent. Press Send again: it will not arrive twice.",
      }));
      if (r.error) {
        again.current = { body, once };
        // Nothing is lost: the words go back in the box.
        startTransition(() => {
          setProblem(r.error ?? null);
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
    const res = await fetch(uploadUrl, { method: "POST", body: fd }).catch(() => null);
    const answer = (await res?.json().catch(() => null)) as { error?: string } | null;
    setUploading(null);
    if (!res?.ok) setProblem(answer?.error ?? "The file could not be sent. Please try again.");
    else router.refresh();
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
      <div className="flex items-end gap-2">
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
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button type="submit" size="lg" className="shrink-0 px-4">
          <AppIcon name="send" />
          <span className="max-sm:sr-only">Send</span>
        </Button>
      </div>
    </form>
  );
}
