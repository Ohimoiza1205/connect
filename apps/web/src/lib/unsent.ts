"use client";
import { useEffect, useState } from "react";

/** The same prefix as other drafts, so signing out clears these too (see forgetDrafts). */
const PREFIX = "connect.draft:message:";

/** A message not sent yet: it is still in the box after looking at another page. */
export function useUnsent(key: string) {
  const [text, setText] = useState("");
  const [read, setRead] = useState(false);
  useEffect(() => {
    let kept: string | null = null;
    try {
      kept = sessionStorage.getItem(PREFIX + key);
    } catch {
      // Storage is switched off.
    }
    // The server cannot know these words, so they arrive after the first drawing.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (kept) setText((now) => now || kept);
    setRead(true);
  }, [key]);
  useEffect(() => {
    if (!read) return;
    try {
      if (text) sessionStorage.setItem(PREFIX + key, text);
      else sessionStorage.removeItem(PREFIX + key);
    } catch {
      // Full or switched off.
    }
  }, [key, text, read]);
  return [text, setText] as const;
}
