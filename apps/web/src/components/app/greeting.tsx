"use client";
import { useSyncExternalStore } from "react";

function partOfDay(hour: number) {
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

const subscribe = () => () => {};

/** "Good morning, Ohinoyi", using the person's own clock (D-016 hand-off into Home). */
export function Greeting({ name, timeZone }: { name: string; timeZone?: string }) {
  const firstName = name.split(/\s+/)[0] ?? name;
  const text = useSyncExternalStore(
    subscribe,
    () => {
      const now = new Date();
      const hour = Number(
        new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone }).format(now),
      );
      const date = new Intl.DateTimeFormat("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
        timeZone,
      }).format(now);
      return `${date}|${partOfDay(hour)}`;
    },
    () => "|Hello",
  );
  const [date, hello] = text.split("|");
  return (
    <div className="connect-step">
      <p className="min-h-6 text-text-2">{date}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">
        {hello}, {firstName}
      </h1>
    </div>
  );
}
