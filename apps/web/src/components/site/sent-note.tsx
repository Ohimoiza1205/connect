"use client";

import type { ReactNode } from "react";
import type { Sent } from "./send-link";

/** What happened to the link, said in place. When copying is blocked, the link itself. */
export function SentNote({
  sent,
  inside = "The drawing is",
  full = "There is too much on the board to fit in a link. Clear a little, or save a picture.",
}: {
  sent: Sent | null;
  /** What travels in the link. */
  inside?: string;
  /** What to do when the drawing does not fit in a link. */
  full?: ReactNode;
}) {
  return (
    <div role="status" className="mt-4 min-h-12 max-w-md text-text-2">
      {sent?.how === "copied" ? (
        <p>
          <strong className="font-semibold text-text">Link copied.</strong> Paste it in a message.{" "}
          {inside} inside the link, so we never get a copy.
        </p>
      ) : null}
      {sent?.how === "shared" ? <p>Sent. {inside} inside the link itself.</p> : null}
      {sent?.how === "big" ? <p>{full}</p> : null}
      {sent?.how === "show" ? (
        <label className="block">
          Copy this link and send it:
          <input
            readOnly
            value={sent.link}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 h-12 w-full rounded-lg border border-border-strong bg-white px-3 text-text"
          />
        </label>
      ) : null}
    </div>
  );
}
