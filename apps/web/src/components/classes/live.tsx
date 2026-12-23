"use client";
import { useEffect, useRef } from "react";
import { usePulse } from "@/components/app/pulse";
import { useQuietRefresh } from "@/lib/unfinished";

/** Draws the page again when one of the person's classes starts or ends a meeting. */
export function RefreshOnLive() {
  const refresh = useQuietRefresh();
  const { live } = usePulse();
  const key = live.map((c) => c.id).join();
  const last = useRef(key);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    refresh();
  }, [key, refresh]);
  return null;
}
