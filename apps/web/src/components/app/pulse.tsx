"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuietRefresh } from "@/lib/unfinished";
import type { PulseState } from "@/server/home/pulse";

type Live = PulseState & { clearCall: () => void };

const PulseContext = createContext<Live>({
  call: null,
  notifications: 0,
  messages: 0,
  messagesAt: null,
  live: [],
  clearCall: () => {},
});

const VISIBLE_MS = 4000;
/** Nobody touched the page for a while: a call still rings, a few seconds later. */
const IDLE_MS = 12_000;
const IDLE_AFTER_MS = 5 * 60_000;
/** Slower in a background tab, but never off. Browsers may slow this down further by themselves. */
const HIDDEN_MS = 15_000;
/** Signed out somewhere else. Asked again now and then, in case the person signs back in. */
const SIGNED_OUT_MS = 60_000;

/** One poll for the whole app: ringing call and unread counts. */
export function PulseProvider({ initial, children }: { initial: PulseState; children: ReactNode }) {
  const [state, setState] = useState(initial);
  // A page load or navigation brings fresher numbers from the server.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setState(initial);
  }

  const answered = useRef<string | null>(null);
  const clearCall = () => {
    answered.current = state.call?.id ?? null;
    setState((s) => ({ ...s, call: null }));
  };

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let touched = Date.now();
    let signedOut = false;
    const touch = () => {
      touched = Date.now();
    };
    const wait = () => {
      if (signedOut) return SIGNED_OUT_MS;
      if (document.visibilityState !== "visible") return HIDDEN_MS;
      return Date.now() - touched > IDLE_AFTER_MS ? IDLE_MS : VISIBLE_MS;
    };
    const next = () => {
      clearTimeout(timer);
      // Spread out, so a full class opening the app together does not ask in step.
      timer = setTimeout(check, wait() * (0.85 + Math.random() * 0.3));
    };
    const check = async () => {
      const res = await fetch("/api/me/pulse", { cache: "no-store" }).catch(() => null);
      if (stopped) return;
      signedOut = res?.status === 401;
      if (res?.ok) {
        const body = (await res.json().catch(() => null)) as PulseState | null;
        // An answer from before the person picked up must not make the call ring again.
        if (body?.call && body.call.id === answered.current) body.call = null;
        if (body && !stopped) setState(body);
      }
      if (!stopped) next();
    };
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      touch();
      clearTimeout(timer);
      void check();
    };
    next();
    document.addEventListener("visibilitychange", wake);
    document.addEventListener("pointerdown", touch);
    document.addEventListener("keydown", touch);
    return () => {
      document.removeEventListener("pointerdown", touch);
      document.removeEventListener("keydown", touch);
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return <PulseContext value={{ ...state, clearCall }}>{children}</PulseContext>;
}

export function usePulse() {
  return useContext(PulseContext);
}

/**
 * Refreshes the page's data when a message arrives in any of the person's conversations, or a call
 * begins or is over. Waits
 * until the page is on screen, because showing a conversation also marks it as read.
 */
export function RefreshOnMessage() {
  const refreshPage = useQuietRefresh();
  const { messagesAt, call } = usePulse();
  const news = `${messagesAt} ${call?.id ?? ""}`;
  const last = useRef(news);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible" || last.current === news) return;
      last.current = news;
      refreshPage();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [news, refreshPage]);
  return null;
}
