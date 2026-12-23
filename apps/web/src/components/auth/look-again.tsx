"use client";
import { useEffect } from "react";
import { useQuietRefresh } from "@/lib/unfinished";

/** Looks every 20 seconds whether a parent has answered, while the page is on the screen. */
export function LookAgain() {
  const refresh = useQuietRefresh();
  useEffect(() => {
    const look = () => document.visibilityState === "visible" && refresh();
    const timer = setInterval(look, 20_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [refresh]);
  return null;
}
