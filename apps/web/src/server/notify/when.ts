import { describeWhen } from "../meetings/format";
import type { Recurrence } from "../meetings/time";

/** The time a piece of news is about. */
export type NewsTime = {
  start: Date;
  durationMin: number;
  recurrence?: string;
  /** The time it was before. */
  was?: Date | null;
};

type Row = {
  body: string | null;
  aboutAt: Date | null;
  aboutMin: number | null;
  aboutRepeat: string | null;
  wasAt: Date | null;
};

export function timeText(t: NewsTime, timeZone: string, now?: Date): string {
  const text = describeWhen(
    t.start,
    t.durationMin,
    timeZone,
    (t.recurrence ?? "none") as Recurrence,
    now,
  );
  return t.was
    ? `${text}. It was ${describeWhen(t.was, t.durationMin, timeZone, "none", now)}.`
    : text;
}

/** What stands under the title of a piece of news, with any time on the reader's own clock. */
export function newsBody(n: Row, timeZone: string, now?: Date): string | null {
  if (!n.aboutAt) return n.body;
  return timeText(
    {
      start: n.aboutAt,
      durationMin: n.aboutMin ?? 60,
      recurrence: n.aboutRepeat ?? "none",
      was: n.wasAt,
    },
    timeZone,
    now,
  );
}
