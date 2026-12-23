"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const QUIET_MS = 10 * 60_000;

/** Keeps a page current while someone looks at it, and at once when they come back to the tab. */
export function LiveRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    let used = Date.now();
    const look = () => {
      // Refreshing counts as using Admin, so a page left open must stop, or it would never sign out.
      if (Date.now() - used > QUIET_MS) return;
      if (document.visibilityState !== "visible" || Date.now() - last < seconds * 1000 - 500)
        return;
      last = Date.now();
      router.refresh();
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
  }, [router, seconds]);
  return null;
}
