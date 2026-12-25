"use client";
import { useState } from "react";
import { REPORT_REASONS } from "@/server/messages/rules";

/**
 * Report someone without leaving the call (COM-05, D-063). It stands where the list of people was,
 * because a window over the call would cover the very thing someone is looking at. The others see
 * nothing of it.
 */
export function ReportInCall({
  name,
  code,
  identity,
  canBlock,
  onClose,
}: {
  name: string;
  code: string;
  identity: string;
  /** Both have an account. */
  canBlock: boolean;
  onClose: () => void;
}) {
  const [state, setState] = useState<"open" | "sending" | "sent" | "failed" | "slow" | "out">(
    "open",
  );
  const [missing, setMissing] = useState(false);
  if (state === "sent") {
    return (
      <div className="flex-1 px-4 pb-4">
        <p role="status" className="py-2">
          Your report was sent to the Connect team. {name} is not told. You can leave the call at
          any time.
        </p>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="h-11 rounded-full border border-[#667082] px-4 font-medium hover:bg-white/10"
        >
          Back to people
        </button>
      </div>
    );
  }
  return (
    <form
      className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-[0.9375rem]"
      data-kept
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const reason = fd.get("reason");
        setMissing(!reason);
        if (!reason || state === "sending") return;
        setState("sending");
        const res = await fetch(`/api/meetings/${code}/report`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            who: identity,
            reason,
            details: String(fd.get("details") ?? ""),
            block: fd.get("block") === "on",
          }),
        }).catch(() => null);
        setState(
          res?.ok ? "sent" : res?.status === 429 ? "slow" : res?.status === 403 ? "out" : "failed",
        );
      }}
    >
      <h3 className="text-base font-semibold wrap-anywhere">Report {name}</h3>
      <fieldset className="mt-2">
        <legend className="text-[#b6bfcd]">What is wrong?</legend>
        {Object.entries(REPORT_REASONS).map(([value, label], i) => (
          <label key={value} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="reason"
              value={value}
              autoFocus={i === 0}
              className="size-5 shrink-0"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label htmlFor="call-report" className="mt-3 block text-[#b6bfcd]">
        What happened (optional)
      </label>
      <textarea
        id="call-report"
        name="details"
        rows={3}
        maxLength={2000}
        className="mt-1 w-full rounded-md border border-[#667082] bg-transparent px-3 py-2 text-base"
      />
      {canBlock ? (
        <label className="mt-2 flex items-start gap-3 py-1">
          <input type="checkbox" name="block" defaultChecked className="mt-0.5 size-5 shrink-0" />
          <span>
            Also block {name}, so they cannot message, call or invite you. In this meeting you still
            see each other.
          </span>
        </label>
      ) : null}
      {missing || state === "failed" || state === "slow" || state === "out" ? (
        <p role="alert" className="mt-2 text-[#f6aea9]">
          {missing
            ? "Choose what is wrong."
            : state === "slow"
              ? "Many reports were sent from here. Please try again in an hour."
              : state === "out"
                ? "You are not in this call any more, or not signed in. Copy what you wrote and send it to us from the Contact page."
                : "This could not be sent. Check your connection and try again."}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={state === "sending"}
          className="h-11 flex-1 rounded-full bg-accent px-4 font-medium text-on-accent"
        >
          {state === "sending" ? "Sending" : "Send report"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-11 flex-1 rounded-full border border-[#667082] px-4 font-medium hover:bg-white/10"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
