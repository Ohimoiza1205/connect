"use client";
import { useState } from "react";
import { ReadWork, type Piece } from "./marked-work";

/** The name of a picture or PDF. A press opens it under its name, instead of downloading it. */
export function ReadHere({ piece, line }: { piece: Piece; line: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0 flex-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="group flex min-h-11 w-full items-center gap-3 text-left"
      >
        {piece.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- private file behind sign-in
          <img
            src={piece.src}
            alt=""
            loading="lazy"
            className={`size-14 shrink-0 rounded-md border border-border-subtle object-cover ${open ? "hidden" : ""}`}
          />
        ) : null}
        <span className="min-w-0">
          <span className="block font-medium wrap-anywhere group-hover:underline">
            {piece.title}
          </span>
          <span className="block text-sm text-text-2">
            {line} <span className="text-accent">{open ? "Close" : "Read"}</span>
          </span>
        </span>
      </button>
      {open ? <ReadWork piece={piece} marks={[]} /> : null}
    </div>
  );
}
