import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { calendarFor } from "@/server/calendar/service";
import { isTimeZone, zonedToUtc } from "@/server/meetings/time";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const asked = z.object({
  date: z.string().max(10),
  time: z.string().max(5),
  timeZone: z.string().max(64).refine(isTimeZone),
  durationMin: z.number().int().min(5).max(1440),
  /** The meeting being changed does not stand in its own way. */
  except: z.string().max(64).optional(),
});

/** What the person already has at a time they are about to plan something. Only their own things. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const parsed = asked.safeParse(await readJson(req));
  const v = parsed.data;
  const start = v && zonedToUtc(v.date, v.time, v.timeZone);
  if (!v || !start) return json({ error: "bad_request" }, 400);
  if (!(await consume(`busy:${session.user.id}`, 120, 600)))
    return json({ error: "too_many" }, 429);
  const end = new Date(start.getTime() + v.durationMin * 60_000);
  const events = await calendarFor(session.user, start, end);
  return json({
    busy: events
      .filter((e) => e.kind === "meeting" && e.end! > start && e.start < end)
      .filter((e) => e.href !== `/meetings/${v.except}`)
      .slice(0, 3)
      .map((e) => ({ title: e.title, start: e.start, end: e.end })),
  });
}
