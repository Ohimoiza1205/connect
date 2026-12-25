"use client";
import { useEffect, useState } from "react";

/** The link of the meeting, at hand while people are already talking. */
export function CopyLink() {
  const [said, setSaid] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          const link = `${window.location.origin}${window.location.pathname}`;
          const ok = await navigator.clipboard.writeText(link).then(
            () => true,
            () => false,
          );
          setSaid(ok ? "Link copied" : "Could not copy");
          setTimeout(() => setSaid(""), 2500);
        }}
        className="h-11 w-full rounded-full border border-[#667082] font-medium hover:bg-white/10"
      >
        {said || "Copy the link for someone else"}
      </button>
      <span role="status" className="sr-only">
        {said}
      </span>
    </>
  );
}

/** For the host: who was asked and is not here, and one press to tell them all. */
export function MissingPeople({
  code,
  present,
  guests,
}: {
  code: string;
  /** How many are here: when it changes, the list is asked for again. */
  present: number;
  /** Someone is here without having signed in, and may be one of these. */
  guests: boolean;
}) {
  const [missing, setMissing] = useState<{ id: string; name: string }[]>([]);
  const [away, setAway] = useState<{ id: string; name: string }[]>([]);
  const [state, setState] = useState<"" | "busy" | "sent" | "later" | "failed">("");
  const url = `/api/meetings/${code}/missing`;
  useEffect(() => {
    let current = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Record<"missing" | "away", { id: string; name: string }[]> | null) => {
        if (!current || !d) return;
        setMissing(d.missing);
        setAway(d.away);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [url, present]);
  const cannot =
    away.length > 0 ? (
      <p className="mt-4 wrap-anywhere text-[#dadce0]">
        Can&apos;t come: {away.map((p) => p.name).join(", ")}
      </p>
    ) : null;
  if (missing.length === 0) return cannot;
  return (
    <section aria-labelledby="missing-h" className="mt-5 border-t border-[#3c4043] pt-4">
      <h3 id="missing-h" className="font-semibold">
        Not here yet
      </h3>
      <ul className="mt-1 max-h-60 overflow-y-auto">
        {missing.map((p) => (
          <li key={p.id} className="flex min-h-9 items-center wrap-anywhere text-[#dadce0]">
            {p.name}
          </li>
        ))}
      </ul>
      {guests ? (
        <p className="mt-1 text-sm text-[#b6bfcd]">
          Someone who joined without signing in may still be on this list.
        </p>
      ) : null}
      <button
        type="button"
        disabled={state !== "" && state !== "failed"}
        onClick={async () => {
          setState("busy");
          const res = await fetch(url, { method: "POST" }).catch(() => null);
          setState(res?.ok ? "sent" : res?.status === 429 ? "later" : "failed");
        }}
        className="mt-3 h-11 w-full rounded-full border border-[#667082] font-medium hover:bg-white/10 disabled:opacity-60"
      >
        {state === "sent"
          ? "They were told"
          : missing.length === 1
            ? "Tell them you are here"
            : "Tell them all you are here"}
      </button>
      <p role="status" className="mt-1 text-sm text-[#b6bfcd] empty:hidden">
        {state === "sent"
          ? "They got an email with the link."
          : state === "later"
            ? "No email went out: you have sent these often. Please wait a while."
            : state === "failed"
              ? "That did not work. Please try again."
              : ""}
      </p>
      {cannot}
    </section>
  );
}
