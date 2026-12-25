"use client";
import { firstName } from "@/lib/names";
import { takeFocus } from "@/lib/take-focus";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { usePulse } from "@/components/app/pulse";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { clearAlert } from "@/lib/call-alerts";
import { pressedCall } from "@/lib/call-intent";
import { startRinging } from "@/lib/ring";

/**
 * Shows a ringing call (MEET-09) anywhere in the signed-in app: who is calling, Accept and
 * Decline. The app's shared poll (PulseProvider) finds the call, also in a background tab.
 */
export function IncomingCall() {
  const router = useRouter();
  const { call, clearCall } = usePulse();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Who was calling, when Answer came too late. */
  const [late, setLate] = useState<string | null>(null);

  // The tab's title says who is calling, for when Connect is behind another tab.
  const caller = call?.callerName;
  useEffect(() => {
    if (!caller) return;
    const before = document.title;
    document.title = `${caller} is calling`;
    return () => {
      document.title = before;
    };
  }, [caller]);

  const callId = call?.id;
  useEffect(() => {
    if (!callId) return;
    return startRinging("in");
  }, [callId]);

  // Answered, declined or over: an alert about it leaves this device's screen too.
  useEffect(() => {
    if (!callId) return;
    return () => clearAlert(callId);
  }, [callId]);

  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => setLate(null), 8000);
    return () => clearTimeout(timer);
  }, [late]);

  if (!call) {
    return late ? (
      <p
        role="alert"
        className="fixed inset-x-0 top-4 z-50 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-xl border border-border-strong bg-raised px-5 py-4 font-medium wrap-anywhere"
      >
        {late} is no longer calling.
      </p>
    ) : null;
  }

  async function answer(accept: boolean, camOn = false) {
    if (!call) return;
    setBusy(true);
    const res = await fetch(`/api/calls/${call.id}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accept }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { code?: string | null } | null;
    setBusy(false);
    // Not answered: it goes on ringing, and can be pressed again.
    setFailed(!body);
    if (!body) return;
    clearCall();
    if (accept && !body.code) setLate(call.callerName);
    if (accept && body?.code) {
      pressedCall(camOn);
      router.push(`/m/${body.code}`);
    }
  }

  return (
    <div
      role="alertdialog"
      // Focus moves here, never onto a button: a space typed at the wrong moment must not answer.
      ref={takeFocus}
      tabIndex={-1}
      aria-labelledby="ring-title"
      aria-describedby="ring-desc"
      className="fixed inset-x-0 top-4 z-50 mx-auto w-[min(27rem,calc(100%-2rem))] rounded-xl border border-border-strong bg-raised p-5 outline-none shadow-[0_16px_60px_rgba(20,23,28,0.28)]"
    >
      <div className="flex items-center gap-4">
        <Avatar id={call.callerId} name={call.callerName} size={64} />
        <div className="min-w-0">
          <p id="ring-title" className="text-xl font-semibold wrap-anywhere">
            {call.callerName} is calling
          </p>
          <p id="ring-desc" className="text-text-2">
            {firstName(call.callerName)} sees you only if you answer with video.
          </p>
        </div>
      </div>
      {failed ? (
        <p role="alert" className="mt-4 text-danger">
          Something went wrong. Check your connection and try again.
        </p>
      ) : null}
      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => answer(false)}
          disabled={busy}
          className={`${ANSWER} bg-danger text-on-accent hover:opacity-90`}
        >
          <AppIcon name="phone" size={22} className="rotate-[135deg]" />
          Decline
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          disabled={busy}
          className={`${ANSWER} border border-border-strong hover:bg-surface`}
        >
          <AppIcon name="phone" size={22} />
          Voice only
        </button>
        <button
          type="button"
          onClick={() => answer(true, true)}
          disabled={busy}
          className={`${ANSWER} bg-accent text-on-accent hover:bg-accent-hover`}
        >
          <AppIcon name="meetings" size={22} />
          Answer
        </button>
      </div>
    </div>
  );
}

const ANSWER =
  "flex h-18 flex-col items-center justify-center gap-1 rounded-lg font-medium disabled:opacity-60";
