"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePulse } from "@/components/app/pulse";
import { Button } from "@/components/ui/button";

/** A short two-tone ring, made in the browser. Browsers may keep it silent until a click. */
function ring(ctx: AudioContext) {
  const now = ctx.currentTime;
  for (const [i, f] of [440, 480].entries()) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.05);
    g.gain.setValueAtTime(0.08, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1);
    o.connect(g).connect(ctx.destination);
    o.start(now + i * 0.001);
    o.stop(now + 1.05);
  }
}

/**
 * Shows a ringing call (MEET-09) anywhere in the signed-in app: who is calling, Accept and
 * Decline. The app's shared poll (PulseProvider) finds the call, also in a background tab.
 */
export function IncomingCall() {
  const router = useRouter();
  const { call, clearCall } = usePulse();
  const [busy, setBusy] = useState(false);
  const audio = useRef<AudioContext | null>(null);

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
    try {
      audio.current ??= new AudioContext();
    } catch {
      audio.current = null;
    }
    const ctx = audio.current;
    if (!ctx) return;
    ring(ctx);
    const t = setInterval(() => ring(ctx), 3000);
    return () => clearInterval(t);
  }, [callId]);

  if (!call) return null;

  async function answer(accept: boolean) {
    if (!call) return;
    setBusy(true);
    const res = await fetch(`/api/calls/${call.id}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accept }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { code?: string | null } | null;
    setBusy(false);
    clearCall();
    if (accept && body?.code) router.push(`/m/${body.code}`);
  }

  return (
    <div
      role="alertdialog"
      aria-labelledby="ring-title"
      aria-describedby="ring-desc"
      className="fixed inset-x-0 top-4 z-50 mx-auto w-[min(26rem,calc(100%-2rem))] rounded-lg border border-border-strong bg-raised p-4 shadow-lg"
    >
      <p id="ring-title" className="text-lg font-semibold">
        {call.callerName} is calling
      </p>
      <p id="ring-desc" className="text-sm text-text-2">
        Video call. Your camera stays off until you choose.
      </p>
      <div className="mt-3 flex gap-2">
        <Button autoFocus onClick={() => answer(true)} disabled={busy}>
          Accept
        </Button>
        <Button variant="secondary" onClick={() => answer(false)} disabled={busy}>
          Decline
        </Button>
      </div>
    </div>
  );
}
