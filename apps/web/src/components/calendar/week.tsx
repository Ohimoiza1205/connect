"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useNow } from "@/components/app/use-now";
import { DialogButton } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { clock } from "@/lib/relative-time";
import { pairFor } from "@/lib/person-colour";
import { MIN_SHOWN, layoutTwo, openAt, startOfToday, startOfWeek } from "@/lib/week-layout";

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

/** Sizes in rem, so the hours grow with the letters inside them. */
const HOUR = 3.25;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => (h === 0 ? "" : `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`);
const at = (min: number) => `${(min / 60) * HOUR}rem`;

type Block = WeekDay["meetings"][number];

const look = (m: Block) => {
  const pair = pairFor(m.colour);
  // What is over steps back by losing its colour, not by fading its letters.
  return m.past
    ? { background: "var(--c-surface)", color: "var(--c-text-2)" }
    : { background: `var(--pair-${pair}-bg)`, color: `var(--pair-${pair}-fg)` };
};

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
  const hours = useRef<HTMLDivElement>(null);
  const anyDue = days.some((d) => d.due.length > 0);
  const nothing = !anyDue && days.every((d) => d.meetings.length === 0);
  const nowMin = minuteOf(now, timeZone);

  // Open at the start of the working day, or an hour before now when it is earlier than that.
  // What was on before stands in its own row, so nobody has to scroll up to know about it.
  const [firstMin] = useState(nowMin);
  const usual = days.some((d) => d.today) ? Math.min(8 * 60, Math.max(0, firstMin - 60)) : 8 * 60;
  // Never in the middle of a meeting: its name is at its top.
  const planned = days.flatMap((d) => d.meetings);
  const start = startOfToday(
    startOfWeek(usual, planned),
    firstMin,
    days.find((d) => d.today)?.meetings ?? [],
  );
  const open = openAt(start, planned);
  const early = days.map((d) => d.meetings.filter((m) => m.endMin <= open));
  const week = days[0]?.date;
  useLayoutEffect(() => {
    if (box.current && hours.current) {
      box.current.scrollTop = (open / 1440) * hours.current.offsetHeight - 8;
    }
    // Only when another week is shown: refreshed data must not move the page under the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const cols = {
    display: "grid",
    // Today has the most to say.
    // Days with nothing on them give their room to the others.
    gridTemplateColumns: `3.75rem ${days
      .map((d) => (d.today ? "1.5fr" : !d.due.length && !d.meetings.length ? "0.6fr" : "1fr"))
      .map((w) => `minmax(0,${w})`)
      .join(" ")}`,
  };
  const rowName = "pt-1 pr-2 text-right text-sm text-text-2";
  return (
    <div className="flex h-[calc(100dvh-18.5rem)] min-h-96 lg:h-[calc(100dvh-14.5rem)] flex-col">
      {nothing ? (
        <p className="pb-4 text-text-2">Nothing this week. Press a time to plan a meeting.</p>
      ) : null}
      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Hours of the week"
        className="relative min-h-0 flex-1 overflow-y-auto border-b border-border-subtle [scrollbar-width:thin]"
      >
        <div className="sticky top-0 z-20 border-b border-border-subtle bg-bg">
          <div style={cols}>
            <span />
            {days.map((d) => (
              <div key={d.date} className="px-1.5 pb-2 text-center">
                <span
                  className={cn("text-sm", d.today ? "font-semibold text-accent" : "text-text-2")}
                >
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
          {early.some((l) => l.length > 0) ? (
            <div style={cols} className="border-t border-border-subtle py-1.5">
              <span className={rowName}>Earlier</span>
              {days.map((d, i) => (
                <ul
                  key={d.date}
                  aria-label={`Earlier on ${d.weekday} ${d.number}`}
                  className="min-w-0 space-y-1 px-0.5"
                >
                  {early[i]!.length > 2 ? (
                    <li>
                      <Crowd day={d} items={early[i]!} className="w-full rounded-md py-1">
                        {early[i]!.length} meetings
                      </Crowd>
                    </li>
                  ) : (
                    early[i]!.map((m) => (
                      <li key={m.key}>
                        <Link
                          href={m.href}
                          title={`${m.title}, ${m.time}. ${m.detail}`}
                          className="line-clamp-2 rounded-md px-2 py-1 text-sm font-medium"
                          style={look(m)}
                        >
                          {m.title}
                          <span className="font-normal">, {m.time.split(" to ")[0]}</span>
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              ))}
            </div>
          ) : null}
          {anyDue ? (
            <div style={cols} className="border-t border-border-subtle py-1.5">
              <span className={rowName}>Due</span>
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
                          "line-clamp-2 rounded-md border px-2 py-1 text-sm font-medium hover:bg-surface",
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
        </div>
        <div ref={hours} className="relative" style={{ ...cols, height: at(1440) }}>
          <div aria-hidden="true">
            {HOURS.map((h) => (
              <div key={h} style={{ height: at(60) }} className="relative">
                <span className="absolute -top-2.5 right-2 text-sm text-text-2 tabular-nums">
                  {hourLabel(h)}
                </span>
              </div>
            ))}
          </div>
          {days.map((d) => {
            const { shown, more } = layoutTwo(d.meetings);
            return (
              <div
                key={d.date}
                className="relative cursor-pointer border-l border-border-subtle"
                // A shortcut for a mouse; the "Schedule" button does the same for everyone.
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const half = Math.min(
                    47,
                    Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * 48)),
                  );
                  const time = `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;
                  router.push(`/meetings/new?date=${d.date}&time=${time}`);
                }}
                style={{
                  backgroundImage:
                    "linear-gradient(to bottom, var(--c-border-subtle) 1px, transparent 1px)",
                  backgroundSize: `100% ${at(60)}`,
                }}
              >
                {shown.map((m) => {
                  const length = Math.max(MIN_SHOWN, m.endMin - m.startMin);
                  return (
                    <Link
                      key={m.key}
                      href={m.href}
                      title={`${m.title}, ${m.time}. ${m.detail}`}
                      className={cn(
                        "absolute overflow-hidden rounded-md px-2 text-sm leading-tight hover:brightness-95",
                        length < 50 ? "flex items-center" : "py-1.5",
                      )}
                      style={{
                        top: `calc(${at(m.startMin)} + 1px)`,
                        height: `calc(${at(length)} - 3px)`,
                        left: `calc(${(m.column / m.columns) * 100}% + 2px)`,
                        width: `calc(${100 / m.columns}% - 5px)`,
                        ...look(m),
                      }}
                    >
                      <span
                        className={cn(
                          "font-semibold",
                          length < 80 ? "block truncate" : "line-clamp-2",
                        )}
                      >
                        {m.title}
                      </span>
                      {length >= 50 ? (
                        <span className="block truncate">{m.time.split(" to ")[0]}</span>
                      ) : null}
                      <span className="sr-only">
                        . {d.weekday} {d.number}, {m.time}. {m.detail}
                      </span>
                    </Link>
                  );
                })}
                {more.map((c) => (
                  <Crowd
                    key={c.items[0]!.key}
                    day={d}
                    items={c.items}
                    className="absolute rounded-md"
                    style={{
                      top: `calc(${at(c.startMin)} + 1px)`,
                      height: `calc(${at(c.endMin - c.startMin)} - 3px)`,
                      left: "calc(50% + 2px)",
                      width: "calc(50% - 5px)",
                    }}
                  >
                    {c.items.length} more
                  </Crowd>
                ))}
                {d.today ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-accent"
                    style={{ top: at(nowMin) }}
                  >
                    <span className="absolute -top-1.25 -left-1.5 size-3 rounded-full bg-accent" />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      <p className="sr-only">It is {clock(now, timeZone)}.</p>
    </div>
  );
}

function minuteOf(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return part("hour") * 60 + part("minute");
}

/** Meetings that do not fit next to each other: one block that opens the whole list. */
function Crowd({
  day,
  items,
  className,
  style,
  children,
}: {
  day: WeekDay;
  items: Block[];
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <DialogButton
      button={children}
      label={`${items.length} meetings on ${day.weekday} ${day.number}`}
      title={`${day.weekday} ${day.number}`}
      className={cn(
        "border border-border-strong bg-bg px-2 text-left text-sm font-semibold hover:bg-surface",
        className,
      )}
      style={style}
    >
      <ul className="-mx-3">
        {items.map((m) => (
          <li key={m.key}>
            <MeetingRow m={m} />
          </li>
        ))}
      </ul>
    </DialogButton>
  );
}

function MeetingRow({ m }: { m: Block }) {
  const pair = pairFor(m.colour);
  return (
    <Link
      href={m.href}
      className="flex min-h-15 items-start gap-3.5 rounded-md px-3 py-2 hover:bg-surface"
    >
      <span
        aria-hidden="true"
        className="mt-1.5 size-2.5 shrink-0 rounded-full"
        style={{ background: m.past ? "var(--c-border-strong)" : `var(--pair-${pair}-fg)` }}
      />
      <span className="min-w-0">
        <span className={cn("block font-medium wrap-anywhere", m.past && "text-text-2")}>
          {m.title}
        </span>
        <span className="block text-sm text-text-2">
          {m.time}. {m.detail}
        </span>
      </span>
    </Link>
  );
}

/** One day of the list for phones. */
function DayRows({ d }: { d: WeekDay }) {
  return (
    <li id={`day-${d.date}`} className="scroll-mt-20">
      <h2 className="font-semibold">{d.today ? "Today" : `${d.weekday} ${d.number}`}</h2>
      {d.due.length + d.meetings.length === 0 ? (
        <p className="mt-1 text-text-2">Nothing planned.</p>
      ) : (
        <ul className="-mx-3 mt-1">
          {d.meetings.map((m) => (
            <li key={m.key}>
              <MeetingRow m={m} />
            </li>
          ))}
          {d.due.map((a) => (
            <li key={a.key}>
              <Link
                href={a.href}
                className="flex min-h-15 items-start gap-3.5 rounded-md px-3 py-2 hover:bg-surface"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-2.5 shrink-0 rounded-sm bg-border-strong"
                />
                <span className="min-w-0">
                  <span className={cn("block font-medium wrap-anywhere", a.done && "text-text-2")}>
                    {a.title}
                  </span>
                  <span className="block text-sm text-text-2">{a.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** The same week as a list of days, for phones. It begins at today; what was before is one press. */
export function WeekList({ days }: { days: WeekDay[] }) {
  const today = days.findIndex((d) => d.today);
  const used = (d: WeekDay) => d.due.length + d.meetings.length > 0;
  const before = days.slice(0, Math.max(0, today)).filter(used);
  const shown = days.slice(Math.max(0, today)).filter((d) => d.today || used(d));
  const [all, setAll] = useState(false);
  return (
    <>
      <nav aria-label="Days" className="mb-5 grid grid-cols-7">
        {days.map((d) => {
          const has = d.due.length + d.meetings.length > 0;
          const inside = (
            <>
              <span className="text-sm">{d.weekday}</span>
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
            <a
              key={d.date}
              href={`#day-${d.date}`}
              className={cls}
              // A day before today is folded away until it is asked for.
              onClick={() => flushSync(() => setAll(true))}
            >
              {inside}
            </a>
          ) : (
            <span key={d.date} className={cn(cls, "text-muted")}>
              {inside}
            </span>
          );
        })}
      </nav>
      {before.length > 0 && !all ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mb-4 inline-flex min-h-11 items-center font-medium text-accent"
        >
          Earlier this week
        </button>
      ) : null}
      <ol className="space-y-7">
        {(all ? [...before, ...shown] : shown).map((d) => (
          <DayRows key={d.date} d={d} />
        ))}
      </ol>
      {shown.length === 0 && before.length === 0 ? (
        <p className="text-text-2">Nothing this week.</p>
      ) : null}
    </>
  );
}
