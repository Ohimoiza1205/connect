"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { useNow } from "@/components/app/use-now";
import { cn } from "@/lib/cn";
import { clock } from "@/lib/relative-time";
import { pairFor } from "@/lib/person-colour";
import { layoutDay } from "@/lib/week-layout";

export type WeekDay = {
  date: string;
  weekday: string;
  number: string;
  today: boolean;
  due: { key: string; title: string; href: string; detail: string; done: boolean }[];
  meetings: {
    key: string;
    title: string;
    href: string;
    time: string;
    detail: string;
    colour: string;
    startMin: number;
    endMin: number;
    past: boolean;
  }[];
};

const HOUR = 52;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => (h === 0 ? "" : `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`);

/** A week as columns of hours, for wide screens. Pressing an empty time starts a new meeting. */
export function WeekGrid({
  days,
  timeZone,
  serverNow,
}: {
  days: WeekDay[];
  timeZone: string;
  serverNow: string;
}) {
  const router = useRouter();
  const now = useNow(serverNow);
  const box = useRef<HTMLDivElement>(null);
  const anyDue = days.some((d) => d.due.length > 0);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const nowMin = part("hour") * 60 + part("minute");

  // Open at the start of the working day, or earlier when something is on earlier.
  const first = Math.min(8 * 60, ...days.flatMap((d) => d.meetings.map((m) => m.startMin)));
  const week = days[0]?.date;
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = Math.max(0, (first / 60) * HOUR - 16);
    // Only when another week is shown: refreshed data must not move the page under the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const cols = "grid grid-cols-[3.75rem_repeat(7,minmax(0,1fr))]";
  return (
    <div className="flex h-[calc(100dvh-11.5rem)] min-h-96 flex-col">
      <div className={cn(cols, "shrink-0 pr-3")}>
        <span />
        {days.map((d) => (
          <div key={d.date} className="px-1.5 pb-2 text-center">
            <span className={cn("text-sm", d.today ? "font-semibold text-accent" : "text-text-2")}>
              {d.weekday}
            </span>
            <span
              className={cn(
                "mx-auto grid size-9 place-items-center rounded-full text-lg font-semibold",
                d.today && "bg-accent text-on-accent",
              )}
            >
              {d.number}
            </span>
          </div>
        ))}
      </div>
      {anyDue ? (
        <div className={cn(cols, "shrink-0 border-t border-border-subtle py-1.5 pr-3")}>
          <span className="pt-1 pr-2 text-right text-xs font-medium text-muted">Due</span>
          {days.map((d) => (
            <ul
              key={d.date}
              aria-label={`Due ${d.weekday} ${d.number}`}
              className="min-w-0 space-y-1 px-0.5"
            >
              {d.due.map((a) => (
                <li key={a.key}>
                  <Link
                    href={a.href}
                    title={`${a.title}. ${a.detail}`}
                    className={cn(
                      "block truncate rounded-md border px-2 py-1 text-sm font-medium hover:bg-surface",
                      a.done
                        ? "border-border-subtle text-muted line-through"
                        : "border-border-strong",
                    )}
                  >
                    {a.title}
                    <span className="sr-only">
                      . {d.weekday} {d.number}. {a.detail}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : null}
      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Hours of the week"
        className="relative min-h-0 flex-1 overflow-y-scroll border-t border-border-subtle [scrollbar-gutter:stable] [scrollbar-width:thin]"
      >
        <div className={cn(cols, "relative")} style={{ height: 24 * HOUR }}>
          <div aria-hidden="true">
            {HOURS.map((h) => (
              <div key={h} style={{ height: HOUR }} className="relative">
                <span className="absolute -top-2 right-2 text-xs text-muted tabular-nums">
                  {hourLabel(h)}
                </span>
              </div>
            ))}
          </div>
          {days.map((d) => (
            <div
              key={d.date}
              className="relative cursor-pointer border-l border-border-subtle"
              // A shortcut for a mouse; the "Schedule" button does the same for everyone.
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const half = Math.min(47, Math.max(0, Math.floor((y / HOUR) * 2)));
                const time = `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;
                router.push(`/meetings/new?date=${d.date}&time=${time}`);
              }}
              style={{
                backgroundImage:
                  "linear-gradient(to bottom, var(--c-border-subtle) 1px, transparent 1px)",
                backgroundSize: `100% ${HOUR}px`,
              }}
            >
              {layoutDay(d.meetings).map((m) => {
                const height = Math.max(26, ((m.endMin - m.startMin) / 60) * HOUR - 3);
                const pair = pairFor(m.colour);
                return (
                  <Link
                    key={m.key}
                    href={m.href}
                    title={`${m.title}, ${m.time}. ${m.detail}`}
                    className={cn(
                      "absolute overflow-hidden rounded-md px-2 text-sm leading-tight hover:brightness-95",
                      height < 40 ? "flex items-center gap-1.5" : "py-1.5",
                      m.past && "opacity-65",
                    )}
                    style={{
                      top: (m.startMin / 60) * HOUR + 1,
                      height,
                      left: `calc(${(m.column / m.columns) * 100}% + 2px)`,
                      width: `calc(${100 / m.columns}% - 5px)`,
                      background: `var(--pair-${pair}-bg)`,
                      color: `var(--pair-${pair}-fg)`,
                    }}
                  >
                    <span
                      className={cn(
                        "font-semibold",
                        height < 70 ? "block truncate" : "line-clamp-2",
                      )}
                    >
                      {m.title}
                    </span>
                    <span className="block shrink-0 truncate">
                      {height < 40 || m.columns > 1 ? m.time.split(" to ")[0] : m.time}
                    </span>
                    <span className="sr-only">
                      . {d.weekday} {d.number}. {m.detail}
                    </span>
                  </Link>
                );
              })}
              {d.today ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-accent"
                  style={{ top: (nowMin / 60) * HOUR }}
                >
                  <span className="absolute -top-1.25 -left-1.5 size-3 rounded-full bg-accent" />
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <p className="sr-only">It is {clock(now, timeZone)}.</p>
    </div>
  );
}

/** The same week as a list of days, for phones. */
export function WeekList({ days }: { days: WeekDay[] }) {
  const shown = days.filter((d) => d.today || d.due.length > 0 || d.meetings.length > 0);
  return (
    <>
      <nav aria-label="Days" className="mb-5 grid grid-cols-7">
        {days.map((d) => {
          const has = d.due.length + d.meetings.length > 0;
          const inside = (
            <>
              <span className="text-xs">{d.weekday}</span>
              <span
                className={cn(
                  "grid size-9 place-items-center rounded-full font-semibold",
                  d.today && "bg-accent text-on-accent",
                )}
              >
                {d.number}
              </span>
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", has ? "bg-accent" : "bg-transparent")}
              />
            </>
          );
          const cls = "flex flex-col items-center gap-1 rounded-md py-1.5";
          return has || d.today ? (
            <a key={d.date} href={`#day-${d.date}`} className={cls}>
              {inside}
            </a>
          ) : (
            <span key={d.date} className={cn(cls, "text-muted")}>
              {inside}
            </span>
          );
        })}
      </nav>
      <ol className="space-y-7">
        {shown.map((d) => (
          <li key={d.date} id={`day-${d.date}`} className="scroll-mt-20">
            <h2 className="font-semibold">{d.today ? "Today" : `${d.weekday} ${d.number}`}</h2>
            {d.due.length + d.meetings.length === 0 ? (
              <p className="mt-1 text-text-2">Nothing planned.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {d.meetings.map((m) => {
                  const pair = pairFor(m.colour);
                  return (
                    <li key={m.key}>
                      <Link
                        href={m.href}
                        className={cn("block rounded-lg px-4 py-3", m.past && "opacity-65")}
                        style={{
                          background: `var(--pair-${pair}-bg)`,
                          color: `var(--pair-${pair}-fg)`,
                        }}
                      >
                        <span className="block font-semibold">{m.title}</span>
                        <span className="block text-sm">
                          {m.time}. {m.detail}
                        </span>
                      </Link>
                    </li>
                  );
                })}
                {d.due.map((a) => (
                  <li key={a.key}>
                    <Link
                      href={a.href}
                      className="block rounded-lg border border-border-strong px-4 py-3"
                    >
                      <span className="block font-semibold">{a.title}</span>
                      <span className="block text-sm text-text-2">{a.detail}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
