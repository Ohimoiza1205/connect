"use client";
import { useEffect } from "react";
import { useQuietRefresh } from "@/lib/unfinished";

const QUIET_MS = 10 * 60_000;

/** Keeps a page current while someone looks at it, and at once when they come back to the tab. */
export function LiveRefresh({ seconds }: { seconds: number }) {
  const refresh = useQuietRefresh();
  useEffect(() => {
    let last = Date.now();
    let used = Date.now();
    const look = () => {
      // Refreshing counts as using Admin, so a page left open must stop, or it would never sign out.
      if (Date.now() - used > QUIET_MS) return;
      if (document.visibilityState !== "visible" || Date.now() - last < seconds * 1000 - 500)
        return;
      last = Date.now();
      refresh();
    };
    const timer = setInterval(look, seconds * 1000);
    const back = () => {
      used = Date.now();
      look();
    };
    const events = ["visibilitychange", "pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => document.addEventListener(e, back, { passive: true }));
    return () => {
      clearInterval(timer);
      events.forEach((e) => document.removeEventListener(e, back));
    };
  }, [refresh, seconds]);
  return null;
}
