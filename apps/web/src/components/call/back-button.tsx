"use client";
import { useEffect, useEffectEvent, useRef } from "react";

const MARK = "connectInCall";

const marked = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);

const OVER = "connectAfterCall";
const over = () => Boolean((window.history.state as Record<string, unknown> | null)?.[OVER]);
let skip: (() => void) | null = null;

/** Puts one step of its own on the way back, so that Back comes to us first. */
function mark() {
  if (skip) window.removeEventListener("popstate", skip);
  skip = null;
  if (over()) {
    // Back in the same call: the step from before is used again.
    const state = { ...(window.history.state as object), [MARK]: true, [OVER]: undefined };
    window.history.replaceState(state, "");
    return;
  }
  // Everything the router keeps there stays there.
  window.history.pushState({ ...(window.history.state as object | null), [MARK]: true }, "");
}

/**
 * The call is over, and Back works as everywhere else. The extra step is not taken off now, because
 * going back takes a moment and would cut off whatever the person presses next: it is passed over
 * when they come to it.
 */
export function leaveCallHistory() {
  if (!marked()) return;
  const state = { ...(window.history.state as object), [MARK]: undefined, [OVER]: true };
  window.history.replaceState(state, "");
  const page = window.location.pathname;
  if (skip) window.removeEventListener("popstate", skip);
  skip = () => {
    if (window.location.pathname === page && !over()) window.history.back();
  };
  window.addEventListener("popstate", skip);
}

/**
 * The Back button of a phone or browser during a call. People press it to close what is open, so
 * it does that, and asks before it ends the call.
 */
export function BackInCall({
  close,
  leave,
  direct,
}: {
  /** Closes what is open. False when nothing was. */
  close: () => boolean;
  leave: () => void;
  /** A call between two people ends when one of them leaves. */
  direct: boolean;
}) {
  const ask = useRef<HTMLDialogElement>(null);
  const back = useEffectEvent(() => {
    mark();
    if (ask.current?.open) ask.current.close();
    else if (!close()) ask.current?.showModal();
  });
  useEffect(() => {
    if (!marked()) mark();
    const onPop = () => {
      if (!marked()) back();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const button = "h-13 flex-1 rounded-lg px-4 text-lg font-medium";
  return (
    <dialog
      ref={ask}
      aria-labelledby="leave-h"
      className="dialog m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border border-[#3a4352] bg-[#222936] p-6 text-[#eef1f6]"
    >
      <h2 id="leave-h" className="text-xl font-semibold">
        {direct ? "End the call?" : "Leave the call?"}
      </h2>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          autoFocus
          onClick={() => ask.current?.close()}
          className={`${button} bg-accent text-on-accent hover:bg-accent-hover`}
        >
          Stay
        </button>
        <button
          type="button"
          onClick={() => {
            ask.current?.close();
            leave();
          }}
          className={`${button} border border-[#667082] hover:bg-white/10`}
        >
          {direct ? "End call" : "Leave"}
        </button>
      </div>
    </dialog>
  );
}
