"use client";
import { useEffect, useState } from "react";
import { onRightTime, rightNow } from "@/lib/right-time";

/**
 * The time, updated every few seconds. Starts from the server's clock so the first paint on the
 * server and in the browser agree.
 */
export function useNow(initial: string, everyMs = 10_000): Date {
  const [now, setNow] = useState(() => new Date(initial));
  useEffect(() => {
    const tick = () => setNow(new Date(rightNow()));
    tick();
    const t = setInterval(tick, everyMs);
    const stop = onRightTime(tick);
    return () => {
      clearInterval(t);
      stop();
    };
  }, [everyMs]);
  return now;
}
