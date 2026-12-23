"use client";
import { useEffect, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { clock } from "@/lib/relative-time";

export type Time = { date: string; time: string; durationMin: number; timeZone: string };
type Busy = { title: string; start: string; end: string };

/** Says so when the person already has something at the time they picked. It never stops them. */
export function AlreadyBusy({ at, except }: { at: Time; except?: string }) {
  const { date, time, durationMin, timeZone } = at;
  const key = `${date} ${time} ${durationMin} ${timeZone}`;
  const [found, setFound] = useState<{ key: string; busy: Busy[] }>({ key: "", busy: [] });
  useEffect(() => {
    if (!date || !time) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/me/busy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time, durationMin, timeZone, except }),
        signal: stop.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { busy: Busy[] } | null) => setFound({ key, busy: d?.busy ?? [] }))
        .catch(() => undefined);
    }, 300);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [key, date, time, durationMin, timeZone, except]);
  const busy = found.key === key ? found.busy : [];
  return (
    <div role="status" className="empty:hidden">
      {busy.map((b) => (
        <p key={b.title + b.start} className="flex items-start gap-2 text-text-2">
          <AppIcon name="calendar" size={20} className="mt-0.5 shrink-0" />
          <span className="wrap-anywhere">
            You already have <span className="font-medium text-text">{b.title}</span> then,{" "}
            {clock(new Date(b.start), timeZone)} to {clock(new Date(b.end), timeZone)}.
          </span>
        </p>
      ))}
    </div>
  );
}

/** Reads the time out of a form as it is filled in. */
export function timeIn(form: HTMLFormElement, timeZone: string): Time {
  const data = new FormData(form);
  return {
    date: String(data.get("date") ?? ""),
    time: String(data.get("time") ?? ""),
    durationMin: Number(data.get("durationMin") ?? 30),
    timeZone: String(data.get("timeZone") ?? timeZone),
  };
}
