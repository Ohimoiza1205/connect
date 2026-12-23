"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Asks the server for the page again when what it shows is over: the next meeting ended, or a new
 * day began. Home is often left open all day.
 */
export function KeepFresh({ until }: { until: string }) {
  const router = useRouter();
  useEffect(() => {
    const left = () => Date.parse(until) - Date.now();
    const refresh = () => {
      if (document.visibilityState === "visible" && left() <= 0) router.refresh();
    };
    const t = setTimeout(refresh, Math.max(left(), 0) + 1000);
    // A laptop that slept, or a tab in the background, catches up when it is looked at.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [until, router]);
  return null;
}
