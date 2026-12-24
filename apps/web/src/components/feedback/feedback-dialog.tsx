"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { FEEDBACK_EVENT, FEEDBACK_KINDS, MAX_FEEDBACK, type FeedbackKind } from "@/lib/feedback";
import { pageShape } from "@/lib/problem";
import { NOT_THROUGH } from "@/lib/steady";

/**
 * "Send feedback", over whatever page someone is on, a call included, so nobody loses their place
 * (D-090). What was written stays until it was sent.
 */
export function FeedbackDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const from = useRef<Element | null>(null);
  /** The same until it arrived, so pressing Send again never sends it twice. */
  const once = useRef<string | null>(null);
  /** Only in the page while it is open, so its words never mix with those of the page itself. */
  const [shown, setShown] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("problem");
  const [text, setText] = useState("");
  const [state, setState] = useState<"write" | "sending" | "sent">("write");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const open = () => {
      if (dialog.current?.open) return;
      from.current = document.activeElement;
      setError(null);
      setState((s) => (s === "sent" ? "write" : s));
      flushSync(() => setShown(true));
      dialog.current?.showModal();
      box.current?.focus();
    };
    window.addEventListener(FEEDBACK_EVENT, open);
    return () => window.removeEventListener(FEEDBACK_EVENT, open);
  }, []);

  async function send() {
    if (state === "sending") return;
    if (!text.trim()) {
      setError("Write a few words first.");
      box.current?.focus();
      return;
    }
    setState("sending");
    setError(null);
    once.current ??= crypto.randomUUID();
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        text,
        page: pageShape(window.location.pathname),
        once: once.current,
      }),
    }).catch(() => null);
    if (res?.ok) {
      once.current = null;
      setText("");
      setState("sent");
      return;
    }
    const answer = (await res?.json().catch(() => null)) as { error?: string } | null;
    setState("write");
    setError(answer?.error ?? NOT_THROUGH);
  }

  if (!shown) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="feedback-h"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      onClose={() => {
        setShown(false);
        // The menu it was opened from may be gone by now.
        if (from.current instanceof HTMLElement && from.current.isConnected) from.current.focus();
      }}
      className="dialog m-auto w-[min(30rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-0 text-left text-base font-normal text-text"
    >
      <form
        className="p-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="feedback-h" className="text-xl font-semibold tracking-tight">
            Send feedback
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="-mt-1.5 -mr-2 h-10 rounded-md px-3 font-medium text-text-2 hover:bg-surface"
          >
            Close
          </button>
        </div>
        {state === "sent" ? (
          <p ref={(el) => el?.focus()} tabIndex={-1} role="status" className="text-lg outline-none">
            Thank you. It was sent to the Connect team.
          </p>
        ) : (
          <>
            <fieldset>
              <legend className="sr-only">What is it?</legend>
              {Object.entries(FEEDBACK_KINDS).map(([value, label]) => (
                <label key={value} className="flex min-h-11 items-center gap-3">
                  <input
                    type="radio"
                    name="kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => setKind(value as FeedbackKind)}
                    className="size-5 shrink-0"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <label htmlFor="feedback-text" className="mt-3 mb-1.5 block font-medium">
              {kind === "problem" ? "What happened?" : "What is your idea?"}
            </label>
            <textarea
              ref={box}
              id="feedback-text"
              rows={5}
              maxLength={MAX_FEEDBACK}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              aria-describedby="feedback-note"
              className="w-full rounded-lg border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
            />
            <p id="feedback-note" className="mt-1.5 text-sm text-text-2">
              We also see which kind of page you are on and which browser you use.
            </p>
            <p role="alert" className="mt-3 text-danger empty:hidden">
              {error}
            </p>
            <Button type="submit" size="lg" className="mt-5" aria-disabled={state === "sending"}>
              {state === "sending" ? "Sending" : "Send"}
            </Button>
          </>
        )}
      </form>
    </dialog>
  );
}
