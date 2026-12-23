"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { NOTHING_SOON, askAgainIn, soonRow, type Soon, type SoonRow } from "@/lib/soon";
import { usePulse } from "./pulse";

const SoonContext = createContext<SoonRow | null>(null);

/**
 * Knows when it is time to go somewhere. Asks seldom, and works out the minutes by itself, so a
 * row comes and goes in time also when the connection is bad.
 */
export function SoonProvider({ timeZone, children }: { timeZone: string; children: ReactNode }) {
  const [soon, setSoon] = useState<Soon>(NOTHING_SOON);
  // Nothing is drawn by the server: it cannot know the moment this is read.
  const [now, setNow] = useState<Date | null>(null);
  const { live } = usePulse();
  const classes = live.map((c) => c.id).join(" ");
  const path = usePathname();
  const latest = useEffectEvent(() => soon);
  /** How far this device's clock is behind ours. */
  const off = useRef(0);
  const again = useRef<() => void>(undefined);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const right = () => new Date(Date.now() + off.current);
    const plan = (s: Soon) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(ask, askAgainIn(s, right()));
    };
    const ask = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      const res = await fetch("/api/me/next", { cache: "no-store" }).catch(() => null);
      const body = res?.ok ? ((await res.json().catch(() => null)) as Soon | null) : null;
      if (stopped) return;
      if (body?.now) off.current = Date.parse(body.now) - Date.now();
      setNow(right());
      if (body) setSoon(body);
      plan(body ?? latest());
    };
    const wake = () => void ask();
    again.current = wake;
    // Also at once when one of the person's classes begins or is over.
    void ask();
    const tick = setInterval(() => setNow(right()), 15_000);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [classes]);
  // While something stands there, another page may be the answer to it ("I can't come").
  const showing = useEffectEvent(() => now !== null && soonRow(soon, now, timeZone) !== null);
  useEffect(() => {
    if (showing()) again.current?.();
  }, [path]);
  // Home shows what is next by itself, in full.
  const row = now && path !== "/home" ? soonRow(soon, now, timeZone) : null;
  return <SoonContext value={row}>{children}</SoonContext>;
}

/** Never taken away from under the finger or the keyboard of somebody who is about to press it. */
function useHeld() {
  const row = useContext(SoonContext);
  const [held, setHeld] = useState<SoonRow | null>(null);
  return {
    row: held ?? row,
    hold: {
      onFocus: () => setHeld(row),
      onBlur: () => setHeld(null),
      onClick: () => setHeld(null),
    },
  };
}

/** In the sidebar, above the person's own row. */
export function SoonSide() {
  const { row, hold } = useHeld();
  return (
    <div role="status" className="shrink-0">
      {row ? (
        <div {...hold} className="mb-3 border-t border-border px-3 pt-4 pb-1">
          <p className="mb-2.5 font-medium">{row.text}</p>
          <Link href={row.href} prefetch={false} className={cn(buttonVariants(), "w-full")}>
            {row.action}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** In the bar at the top of a phone. */
export function SoonTop() {
  const { row, hold } = useHeld();
  return (
    <div role="status" className="flex min-w-0 flex-1 justify-center lg:hidden">
      {row ? (
        <Link
          {...hold}
          href={row.href}
          prefetch={false}
          aria-label={`${row.short}. ${row.text}`}
          className={cn(buttonVariants(), "min-w-0 px-3.5 tight:whitespace-nowrap")}
        >
          <span className="tight:hidden">{row.short}</span>
          <span className="hidden tight:inline">{row.action}</span>
        </Link>
      ) : null}
    </div>
  );
}
