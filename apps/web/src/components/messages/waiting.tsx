"use client";
import { useState, useTransition } from "react";
import type { FormResult } from "@/components/classes/action-form";

export type WaitingMessage = { id: string; body: string; when: string; refused: boolean };

/** Messages that wait for their time (D-083). Only their author sees them. */
export function Waiting({
  rows,
  act,
  open,
}: {
  rows: WaitingMessage[];
  act: (id: string, what: "send" | "drop") => Promise<FormResult>;
  /** Whether the two can write to each other now. */
  open: boolean;
}) {
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  if (rows.length === 0) return null;
  const press = (id: string, what: "send" | "drop") =>
    start(async () => {
      const r = await act(id, what).catch(() => ({
        error: "That did not work. Please try again.",
      }));
      setProblem(r.error ?? null);
    });
  const link = "min-h-11 px-1 font-medium text-accent hover:underline disabled:opacity-60";
  return (
    <section
      aria-label="Waiting to be sent"
      className="max-h-40 overflow-y-auto border-t border-border-subtle py-1.5 text-sm"
    >
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <ul>
        {rows.map((w) => (
          <li key={w.id} className="flex flex-wrap items-center gap-x-3">
            <p className="min-w-40 flex-1 truncate max-sm:basis-full max-sm:pt-1.5">
              <span className={w.refused ? "font-medium text-danger" : "font-medium"}>
                {w.refused ? "Not sent" : w.when}
              </span>{" "}
              <span className="text-text-2">{w.body}</span>
            </p>
            {open ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => press(w.id, "send")}
                className={link}
              >
                Send now
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy}
              onClick={() => press(w.id, "drop")}
              className={link}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
