"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { PulseState } from "@/server/home/pulse";

type Live = PulseState & { clearCall: () => void };

const PulseContext = createContext<Live>({
  call: null,
  notifications: 0,
  messages: 0,
  messagesAt: null,
  clearCall: () => {},
});

const VISIBLE_MS = 3000;
/** Slower in a background tab, but never off: a call must still ring there. */
const HIDDEN_MS = 10_000;

/** One poll for the whole app: ringing call and unread counts. */
export function PulseProvider({ initial, children }: { initial: PulseState; children: ReactNode }) {
  const [state, setState] = useState(initial);
  // A page load or navigation brings fresher numbers from the server.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setState(initial);
  }

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      clearTimeout(timer);
      timer = setTimeout(check, document.visibilityState === "visible" ? VISIBLE_MS : HIDDEN_MS);
    };
    const check = async () => {
      const res = await fetch("/api/me/pulse", { cache: "no-store" }).catch(() => null);
      if (stopped) return;
      // Signed out somewhere else: stop asking. The next click goes to sign-in.
      if (res?.status === 401) return;
      if (res?.ok) {
        const body = (await res.json().catch(() => null)) as PulseState | null;
        if (body && !stopped) setState(body);
      }
      if (!stopped) next();
    };
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      void check();
    };
    next();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return (
    <PulseContext value={{ ...state, clearCall: () => setState((s) => ({ ...s, call: null })) }}>
      {children}
    </PulseContext>
  );
}

export function usePulse() {
  return useContext(PulseContext);
}

/**
 * Refreshes the page's data when a message arrives in any of the person's conversations. Waits
 * until the page is on screen, because showing a conversation also marks it as read.
 */
export function RefreshOnMessage() {
  const router = useRouter();
  const { messagesAt } = usePulse();
  const last = useRef(messagesAt);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible" || last.current === messagesAt) return;
      last.current = messagesAt;
      router.refresh();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [messagesAt, router]);
  return null;
}
