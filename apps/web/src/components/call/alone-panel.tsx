"use client";
import { useState } from "react";

const noShare = () => typeof navigator === "undefined" || !navigator.share;

/** Shown while a person is the only one in the call: what they need to do, or that they can wait. */
export function AlonePanel({
  title,
  isHost,
  othersLeft,
  invited,
  ofClass,
  onRooms,
}: {
  title: string;
  isHost: boolean;
  /** Other people were here and have gone. */
  othersLeft: boolean;
  invited: number;
  /** A class meeting: the class sees it on its own, so there is nothing to send. */
  ofClass: string | null;
  /** For hosts while breakout rooms are open: shows them. */
  onRooms: (() => void) | null;
}) {
  const [said, setSaid] = useState("");
  const link = `${window.location.origin}${window.location.pathname}`;
  if (onRooms) {
    return (
      <div className="rounded-lg bg-[#1a202a] px-5 py-4">
        <p className="text-base font-medium">Everyone is in breakout rooms</p>
        <button
          type="button"
          onClick={onRooms}
          className="mt-3 h-12 w-full rounded-full border border-[#667082] font-medium hover:bg-white/10"
        >
          See rooms
        </button>
      </div>
    );
  }
  if (othersLeft || !isHost) {
    return (
      <p className="rounded-lg bg-[#1a202a] px-5 py-4 text-base font-medium">
        {othersLeft ? "Everyone else has left" : "Waiting for the others to join"}
      </p>
    );
  }
  if (ofClass) {
    return (
      <div className="rounded-lg bg-[#1a202a] px-5 py-4">
        <p className="text-base font-medium">Waiting for your class</p>
        <p className="mt-1 text-[0.9375rem] text-[#b6bfcd]">
          Everyone in {ofClass} sees this meeting on their Home page and can join from there.
        </p>
      </div>
    );
  }
  return (
    <section aria-labelledby="alone-h" className="rounded-lg bg-[#1a202a] p-5">
      <h2 id="alone-h" className="text-lg font-semibold">
        You are the only one here
      </h2>
      <p className="mt-1 text-[0.9375rem] text-[#b6bfcd]">
        {invited > 0
          ? `${invited === 1 ? "1 person is" : `${invited} people are`} invited. Anyone else needs this link.`
          : "Send this link to the people you want to talk to."}
      </p>
      <p className="mt-4 rounded-md border border-[#3a4352] bg-[#0f1319] px-3 py-2.5 text-sm wrap-anywhere select-all">
        {link.replace(/^https?:\/\//, "")}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={async () => {
            const ok = await navigator.clipboard.writeText(link).then(
              () => true,
              () => false,
            );
            setSaid(ok ? "Copied" : "Could not copy");
            setTimeout(() => setSaid(""), 2000);
          }}
          className="h-12 flex-1 rounded-full bg-accent font-medium text-on-accent hover:bg-accent-hover"
        >
          {said || "Copy link"}
        </button>
        {noShare() ? null : (
          <button
            type="button"
            onClick={() => void navigator.share({ title, url: link }).catch(() => undefined)}
            className="h-12 flex-1 rounded-full border border-[#667082] font-medium hover:bg-white/10"
          >
            Send it
          </button>
        )}
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
    </section>
  );
}
