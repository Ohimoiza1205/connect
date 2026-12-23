"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const KEY = "connect.left-board";

/** Leaving a whiteboard: what was just drawn is saved a moment later. */
export function leftBoard() {
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage is switched off: the picture is right after the next visit.
  }
}

/** In a list of whiteboards: looks once more when someone has just come from one. */
export function FreshPictures() {
  const router = useRouter();
  useEffect(() => {
    let at = 0;
    try {
      at = Number(sessionStorage.getItem(KEY));
      sessionStorage.removeItem(KEY);
    } catch {
      return;
    }
    if (Date.now() - at > 10_000) return;
    // Not stopped when the page is drawn again: it is one question, and harmless.
    setTimeout(() => router.refresh(), 3000);
  }, [router]);
  return null;
}
