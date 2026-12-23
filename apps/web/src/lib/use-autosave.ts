"use client";
import { useEffect, useState } from "react";
import { Autosaver, type SaveState } from "./autosave";

async function patch(url: string, body: string) {
  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
      // Browsers finish small requests even after the page is closed.
      keepalive: body.length < 15_000,
    });
    if (res.ok) return "saved" as const;
    return res.status === 409 || res.status === 422 ? ("refused" as const) : ("failed" as const);
  } catch {
    return "failed" as const;
  }
}

/** Saves what someone types a moment after they pause, and at once when they leave the page. */
export function useAutosave(url: string) {
  const [state, setState] = useState<SaveState>("idle");
  const [saver] = useState(() => new Autosaver((body) => patch(url, body), setState));
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") saver.now();
    };
    const leave = () => saver.now();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      saver.now();
    };
  }, [saver]);
  return {
    state,
    change: (value: unknown) => saver.change(value),
    flush: () => saver.flush(),
    settle: () => saver.settle(),
  };
}
