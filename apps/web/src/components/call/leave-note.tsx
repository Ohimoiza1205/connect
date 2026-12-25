"use client";
import { useState } from "react";
import { firstName } from "@/lib/names";

/** Nobody answered: say in a few words what it was about. It waits on their Home. */
export function LeaveNote({ meetingId, name }: { meetingId: string; name: string }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const first = firstName(name);
  if (state === "sent")
    return (
      <p role="status" className="text-lg">
        {first} will see your note.
      </p>
    );
  return (
    <form
      className="w-full max-w-sm space-y-2.5 text-left"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || state === "sending") return;
        setState("sending");
        const res = await fetch("/api/calls/note", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ meeting: meetingId, text }),
        }).catch(() => null);
        setState(res?.ok ? "sent" : "failed");
      }}
    >
      <label htmlFor="call-note" className="block font-medium">
        Leave {first} a note
      </label>
      <textarea
        id="call-note"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Call me after dinner"
        className="field-sizing-content block max-h-40 min-h-18 w-full resize-none rounded-lg border border-[#667082] bg-[#1a202a] px-3.5 py-2.5 text-lg text-[#eef1f6] outline-none placeholder:text-[#9aa0a6] focus:border-[#8ab4f8]"
      />
      {state === "failed" ? (
        <p role="alert" className="text-[#f6aea9]">
          Your note was not sent. Please try again.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!text.trim() || state === "sending"}
        className="h-12 w-full rounded-full bg-accent text-lg font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50"
      >
        Send
      </button>
    </form>
  );
}
