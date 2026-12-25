"use client";
import { useEffect } from "react";
import { useQuietRefresh } from "@/lib/unfinished";

/** Looks again every few seconds until the replay is ready, while the page is on the screen. */
export function LookForLesson() {
  const refresh = useQuietRefresh();
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), 4000);
    return () => clearInterval(timer);
  }, [refresh]);
  return null;
}
