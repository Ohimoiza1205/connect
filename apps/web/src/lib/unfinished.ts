"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const touched = new Set<Field>();

if (typeof document !== "undefined") {
  const isField = (t: EventTarget | null): t is Field =>
    t instanceof HTMLInputElement ||
    t instanceof HTMLTextAreaElement ||
    t instanceof HTMLSelectElement;
  document.addEventListener("input", (e) => isField(e.target) && touched.add(e.target), true);
  // Sent. If it is refused, the next letter counts it in again.
  document.addEventListener(
    "submit",
    (e) => {
      for (const f of touched) if (f.form === e.target) touched.delete(f);
    },
    true,
  );
}

/**
 * Is something half filled in on this page that would be gone after loading it again? Fields that
 * keep their own words (drafts) carry data-kept and do not count.
 */
export function hasUnfinished(): boolean {
  for (const f of touched) {
    if (!f.isConnected || f.value === "") touched.delete(f);
    else if (!f.hasAttribute("data-kept")) return true;
  }
  return false;
}

/**
 * Like router.refresh(), for a page that refreshes by itself. When a new version of Connect is
 * online, or it does not answer, Next loads the whole page again and with it everything that was
 * typed (D-060). So this waits for as long as someone is filling something in.
 */
export function useQuietRefresh(): () => void {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(() => {
    const look = () => {
      clearTimeout(timer.current);
      if (hasUnfinished()) timer.current = setTimeout(look, 5000);
      else router.refresh();
    };
    look();
  }, [router]);
}
