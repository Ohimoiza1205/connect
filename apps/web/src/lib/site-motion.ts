"use client";

import { useSyncExternalStore } from "react";

/*
 * One pause switch for every moving picture on the website (D-042, WCAG 2.2.2). Pausing the
 * sample call, the wall of people or the switch on the features page stops all of them, and
 * the choice is kept for the visit.
 */
const KEY = "connect-site-paused";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setSitePaused(paused: boolean) {
  try {
    sessionStorage.setItem(KEY, paused ? "1" : "0");
  } catch {
    // storage blocked: the switch still works until the page reloads
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True when the visitor paused the website's moving pictures. */
export function useSitePaused(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
