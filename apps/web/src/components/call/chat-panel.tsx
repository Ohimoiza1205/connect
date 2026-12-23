"use client";
import { useEffect, useRef, useState } from "react";
import { linkify } from "@/lib/linkify";
import { CallIcon } from "./icons";

export type ChatLine = {
  id: string;
  from: string;
  text: string;
  at: Date;
  mine: boolean;
  note?: boolean;
};

export function ChatPanel({
  lines,
  onSend,
  canSend,
}: {
  lines: ChatLine[];
  onSend: (text: string) => Promise<void>;
  canSend: boolean;
}) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines.length]);
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <>
      <div
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4"
        tabIndex={0}
        role="log"
        aria-label="Messages"
      >
        <p className="text-sm text-[#9aa0a6]">
          Messages are only seen by people in the call and are not saved after it ends.
        </p>
        {lines.map((l) =>
          l.note ? (
            <p key={l.id} className="text-sm text-[#9aa0a6]">
              {l.text}
            </p>
          ) : (
            <div key={l.id}>
              <p className="text-sm">
                <span className="font-semibold">{l.from}</span>{" "}
                <span className="text-[#9aa0a6]">{time.format(l.at)}</span>
              </p>
              <p className="break-words whitespace-pre-wrap">
                {linkify(l.text).map((t, i) =>
                  t.href ? (
                    <a
                      key={i}
                      href={t.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-[#8ab4f8] underline underline-offset-2"
                    >
                      {t.text}
                    </a>
                  ) : (
                    t.text
                  ),
                )}
              </p>
            </div>
          ),
        )}
        <div ref={end} />
      </div>
      {!canSend ? (
        <p className="p-3 text-sm text-[#bdc1c6]">The host has turned off chat for participants.</p>
      ) : null}
      <p role="alert" className="px-4 pt-2 text-sm text-[#f6aea9] empty:hidden">
        {problem ? "Not sent. Try again when the connection is back." : ""}
      </p>
      <form
        hidden={!canSend}
        className="flex gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const words = text;
          setText("");
          setProblem(false);
          onSend(words).catch(() => {
            setProblem(true);
            setText((now) => now || words);
          });
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Message everyone
        </label>
        <input
          id="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          placeholder="Send a message to everyone"
          className="h-12 min-w-0 flex-1 rounded-md border border-[#5f6368] bg-[#1b1c1f] px-3 text-base text-white placeholder:text-[#9aa0a6]"
        />
        <button
          type="submit"
          aria-label="Send"
          className="grid size-12 place-items-center rounded-md text-[#bdc1c6] hover:bg-white/10"
        >
          <CallIcon name="send" size={22} />
        </button>
      </form>
    </>
  );
}
