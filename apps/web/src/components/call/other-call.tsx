"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { pressedCall } from "@/lib/call-intent";
import { firstName } from "@/lib/names";
import type { PulseState } from "@/server/home/pulse";

/** Someone rings while this person is already in a call: a quiet notice, no ringing in their ear. */
export function OtherCall() {
  const router = useRouter();
  const [call, setCall] = useState<PulseState["call"]>(null);
  const [done, setDone] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** Who was calling, when the answer came too late. */
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    const look = async () => {
      const res = await fetch("/api/me/pulse", { cache: "no-store" }).catch(() => null);
      const pulse = res?.ok ? ((await res.json().catch(() => null)) as PulseState | null) : null;
      if (!stop && pulse) setCall(pulse.call);
    };
    const t = setInterval(look, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (!late) return;
    const t = setTimeout(() => setLate(null), 8000);
    return () => clearTimeout(t);
  }, [late]);
  if (!call || call.id === done) {
    return late ? (
      <p role="alert" className={`${CARD} text-center font-medium wrap-anywhere`}>
        {late} is no longer calling.
      </p>
    ) : null;
  }
  async function answer(accept: boolean) {
    if (!call) return;
    const res = await fetch(`/api/calls/${call.id}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accept }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { code?: string | null } | null;
    setFailed(!body);
    if (!body) return;
    setDone(call.id);
    if (accept && !body.code) setLate(call.callerName);
    if (accept && body.code) {
      // They answered, so no second press on the next page. Leaving this one ends this call for them.
      pressedCall(false);
      router.push(`/m/${body.code}`);
    }
  }
  return (
    <div role="alert" className={CARD}>
      <p className="font-medium wrap-anywhere">{call.callerName} is calling you</p>
      {failed ? <p className="mt-1 text-[#f6aea9]">Something went wrong. Try again.</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void answer(false)}
          className="h-11 flex-1 rounded-full bg-accent px-3 font-medium text-on-accent hover:bg-accent-hover"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => void answer(true)}
          className="h-11 flex-1 rounded-full border border-[#667082] px-3 font-medium whitespace-nowrap hover:bg-white/10"
        >
          Leave and talk to {firstName(call.callerName)}
        </button>
      </div>
    </div>
  );
}

const CARD =
  "absolute top-3 left-1/2 z-30 w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-lg border border-[#3a4352] bg-[#222936] px-4 py-3 shadow-lg";
