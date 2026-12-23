"use client";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { withPeople } from "@/lib/with-people";
import { LeftOff } from "@/components/board/left-off";
import { clock, dayWord, startsText } from "@/lib/relative-time";
import type { DayItem, NextUp } from "@/server/home/service";
import { useNow } from "./use-now";

/** The next thing to be at, large, with one button. */
export function NextUpPanel({
  next,
  timeZone,
  serverNow,
}: {
  next: NextUp;
  timeZone: string;
  serverNow: string;
}) {
  const now = useNow(serverNow);
  const start = new Date(next.start);
  const end = new Date(next.end);
  // Ten minutes before the start the button takes the accent: it is time to go.
  const soon = start.getTime() - now.getTime() <= 10 * 60_000;
  // Nobody joins a meeting that is days away. They look at it, plan it or change it.
  const far = next.waiting.length === 0 && start.getTime() - now.getTime() > 12 * 3_600_000;
  return (
    <section
      aria-labelledby="next-h"
      className="flex min-w-0 flex-wrap items-start justify-between gap-x-8 gap-y-6"
    >
      <div className="min-w-0 flex-1 basis-72">
        <p className={cn("text-base font-semibold", soon ? "text-accent" : "text-text-2")}>
          {next.instant
            ? `Started at ${clock(start, timeZone)}`
            : startsText(start, end, now, timeZone)}
        </p>
        <h2 id="next-h" className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">
          <Link href={next.href} className="hover:underline">
            {next.title}
          </Link>
        </h2>
        {next.waiting.length > 0 ? (
          <p className="mt-1 font-semibold text-accent">
            {withPeople(next.waiting)} {next.waiting.length === 1 ? "is" : "are"} waiting to be let
            in
          </p>
        ) : (
          <p className="mt-1 text-text-2">
            {next.isHost ? "You are the host" : `With ${next.hostName}`}
          </p>
        )}
        <Link
          href={far ? next.href : `/m/${next.code}`}
          className={cn(
            buttonVariants({
              variant: soon || next.waiting.length > 0 ? "primary" : "secondary",
              size: "lg",
            }),
            "mt-5 w-full sm:w-auto sm:min-w-36",
          )}
        >
          {far ? "See details" : next.isHost && !next.instant ? "Start" : "Join"}
          <span className="sr-only"> {next.title}</span>
        </Link>
      </div>
      {next.board ? (
        <LeftOff
          board={next.board}
          when={dayWord(new Date(next.board.editedAt), now, timeZone)}
          className="w-full max-w-52 max-sm:hidden"
        />
      ) : null}
    </section>
  );
}

type Row = { type: "item"; item: DayItem; state: "past" | "now" | "later" } | { type: "you" };

/** Puts "you are here" between what is over and what is still to come. */
export function dayRows(items: DayItem[], now: Date): Row[] {
  const t = now.getTime();
  const rows: Row[] = [];
  let placed = false;
  for (const item of items) {
    const start = Date.parse(item.start);
    const end = item.end ? Date.parse(item.end) : start;
    const state = end <= t ? "past" : start <= t ? "now" : "later";
    if (!placed && state === "now") placed = true;
    if (!placed && state === "later") {
      rows.push({ type: "you" });
      placed = true;
    }
    rows.push({ type: "item", item, state });
  }
  if (!placed) rows.push({ type: "you" });
  return rows;
}

/**
 * Your place in the day. The logo's own shapes: a line with a gap for every meeting, and the
 * dot is you. When a meeting starts, the dot sits in its gap.
 */
export function DayLine({
  items,
  timeZone,
  serverNow,
}: {
  items: DayItem[];
  timeZone: string;
  serverNow: string;
}) {
  const now = useNow(serverNow);
  const [showPast, setShowPast] = useState(false);
  const rows = dayRows(items, now);
  const past = rows.filter((r) => r.type === "item" && r.state === "past").length;
  const hide = past > 1 && !showPast;
  const visible = rows.filter((r) => !(hide && r.type === "item" && r.state === "past"));
  return (
    <div>
      {past > 1 ? (
        <button
          type="button"
          aria-expanded={showPast}
          onClick={() => setShowPast((s) => !s)}
          className="mb-1 ml-[7.5rem] rounded-sm text-sm font-medium text-text-2 hover:text-text"
        >
          {showPast ? "Hide earlier" : `${past} earlier today`}
        </button>
      ) : null}
      <ol>
        {visible.map((row, i) => (
          <li
            key={row.type === "you" ? "you" : row.item.key}
            className="grid grid-cols-[4.5rem_1rem_minmax(0,1fr)] gap-x-3.5"
          >
            {row.type === "you" ? (
              <>
                <span className="self-center text-right text-sm font-semibold whitespace-nowrap text-accent tabular-nums">
                  {clock(now, timeZone)}
                </span>
                <Rail first={i === 0} last={i === visible.length - 1} mark="you" />
                <span className="flex h-10 items-center text-sm font-semibold text-accent">
                  Now
                </span>
              </>
            ) : (
              <>
                <time
                  dateTime={row.item.start}
                  className={cn(
                    "self-center text-right text-sm font-medium whitespace-nowrap tabular-nums",
                    row.state === "past" ? "text-muted" : "text-text-2",
                  )}
                >
                  {clock(new Date(row.item.start), timeZone)}
                </time>
                <Rail
                  first={i === 0}
                  last={i === visible.length - 1}
                  mark={row.item.kind === "due" ? "due" : row.state === "now" ? "live" : "gap"}
                />
                <Link
                  href={row.item.href}
                  className={cn(
                    "my-0.5 flex min-h-15 flex-col justify-center rounded-md px-3 py-2 -ml-3 hover:bg-surface",
                    row.state === "past" && "text-muted",
                    row.state === "now" && "row-open bg-accent-subtle hover:bg-accent-subtle",
                  )}
                >
                  <span className="line-clamp-2 font-medium wrap-anywhere">
                    {row.item.kind === "due" ? "Due: " : ""}
                    {row.item.title}
                  </span>
                  <span className="line-clamp-2 text-sm text-text-2">
                    {row.state === "now" && row.item.end
                      ? `Happening now, until ${clock(new Date(row.item.end), timeZone)}`
                      : row.item.detail}
                  </span>
                </Link>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One row's piece of the line. Meetings leave a gap with round ends, like the ring. */
function Rail({
  first,
  last,
  mark,
}: {
  first: boolean;
  last: boolean;
  mark: "you" | "gap" | "live" | "due";
}) {
  const open = mark === "gap" || mark === "live";
  const line = "absolute left-1/2 w-[3px] -translate-x-1/2 bg-border";
  return (
    <span aria-hidden="true" className="relative">
      <span
        className={cn(
          line,
          first && "rounded-t-full",
          open && "rounded-b-full",
          first ? "top-3" : "top-0",
        )}
        style={{ bottom: open ? "calc(50% + 11px)" : "50%" }}
      />
      <span
        className={cn(
          line,
          last && "rounded-b-full",
          open && "rounded-t-full",
          last ? "bottom-3" : "bottom-0",
        )}
        style={{ top: open ? "calc(50% + 11px)" : "50%" }}
      />
      {mark === "you" || mark === "live" ? (
        <span className="absolute top-1/2 left-1/2 size-3.5 -translate-1/2 rounded-full bg-accent" />
      ) : null}
      {mark === "due" ? (
        <span className="absolute top-1/2 left-1/2 size-3 -translate-1/2 rounded-[3px] border-2 border-border-strong bg-bg" />
      ) : null}
    </span>
  );
}
