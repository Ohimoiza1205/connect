"use client";
import { useEffect, useState } from "react";
import { Draft, type DraftView } from "./draft";

/** Looks after what someone writes on a page (see Draft). */
export function useDraft<T>(o: { url: string; readUrl?: string; owner: string; initial: T }) {
  const [view, setView] = useState<DraftView<T>>({
    value: o.initial,
    state: "idle",
    other: null,
  });
  const [draft] = useState(() => new Draft<T>({ ...o, tell: setView }));
  useEffect(() => {
    draft.start();
    const seen = () => draft.now();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", seen);
    window.addEventListener("online", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pagehide", seen);
      window.removeEventListener("online", seen);
      draft.stop();
    };
  }, [draft]);
  return { ...view, draft };
}
