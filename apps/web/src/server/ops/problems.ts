import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { browserOf, errorKind, pageShape, placeInCode } from "@/lib/problem";
import { db } from "../db";
import { consume, networkKey } from "../rate";
import { BROWSER, countError, hourOf } from "./errors";
import { recentErrors } from "./watch";

/** How often one network counts for the same problem in an hour: a school shares one address. */
const SAME_FROM_ONE = 5;
const ALL_FROM_ONE = 20;
/** Different problems in an hour. The ones after that count together, so nobody can fill the table. */
const DIFFERENT = 50;

/** Characters shown around the place in our code. */
const AROUND = 90;

/**
 * Our own code at the place a report names, for whoever repairs it: the scripts are made small, so
 * a line number alone leads nowhere. Null when we have no such file, which also means that a
 * made-up name is not kept. Files of the last versions are there too (scripts/keep-static.mjs).
 */
export async function codeAt(at: string): Promise<string | null> {
  const place = placeInCode(at);
  if (!place) return null;
  const [file, line, column] = place.split(":");
  try {
    const text = await readFile(path.join(process.cwd(), ".next", "static", file!), "utf8");
    const row = text.split("\n")[Number(line) - 1];
    const from = Number(column) - 1;
    if (row === undefined || from > row.length) return null;
    return row.slice(Math.max(0, from - AROUND), from + AROUND);
  } catch {
    return null;
  }
}

const Report = z.object({
  page: z.string().max(200),
  name: z.string().max(60),
  at: z.string().max(200).nullable(),
});

/**
 * Counts a report from a browser (D-061). Everybody can send one, so nothing in it is trusted or
 * kept as it came: each part is looked up again, and no line is logged.
 */
export async function countProblem(input: unknown, ip: string | null, ua: string | null) {
  const parsed = Report.safeParse(input);
  if (!parsed.success) return;
  const page = pageShape(parsed.data.page);
  const what = errorKind(parsed.data.name);
  const name = `${what}, ${browserOf(ua)}`;
  const at = parsed.data.at && (await codeAt(parsed.data.at)) ? parsed.data.at : null;

  const hour = Math.floor(Date.now() / 3_600_000);
  const net = `${networkKey(ip)}:${hour}`;
  if (!(await consume(`problem:${net}`, ALL_FROM_ONE, 3600))) return;
  // Not per browser: whoever sends reports can name any.
  if (!(await consume(`problem:${net}:${page}:${what}`, SAME_FROM_ONE, 3600))) return;
  const known = await db().errorCount.findFirst({
    where: { hour: hourOf(new Date()), route: page, kind: BROWSER, name },
    select: { id: true },
  });
  const room = known !== null || (await consume(`problem-kinds:${hour}`, DIFFERENT, 3600));
  countError(
    room
      ? { route: page, kind: BROWSER, name, digest: at }
      : { route: "Other pages", kind: BROWSER, name: "Other", digest: null },
  );
}

/** What browsers reported in the last 24 hours, each with the code it points at. */
export async function recentProblems(now = new Date()) {
  const rows = await recentErrors("browser", now);
  return Promise.all(
    rows.map(async (r) => {
      const at = r._max.digest;
      return { ...r, at, code: at ? await codeAt(at) : null };
    }),
  );
}
