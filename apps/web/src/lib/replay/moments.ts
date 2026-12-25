import { pagesOf } from "@/components/board/view";
import type { Box, ReplayElement, Timeline } from "./timeline";

/** Something to go to: a page the teacher turned to, or words somebody wrote on the board. */
export type Moment = { t: number; text: string; page: boolean };

/** A page counts once the teacher stayed on it this long. */
const STAY_MS = 3000;
const LONGEST = 120;
const MOST = 400;

const oneLine = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > LONGEST ? `${line.slice(0, LONGEST - 1).trimEnd()}…` : line;
};
/** A single letter or number beside a drawing says nothing in a list. */
const saysSomething = (text: string) => text.replace(/\s/g, "").length > 2;

/** How much of `page` is seen, and how much of what is seen is `page`. */
function seen(page: Box, view: Box) {
  const across = Math.min(page[0] + page[2], view[0] + view[2]) - Math.max(page[0], view[0]);
  const down = Math.min(page[1] + page[3], view[1] + view[3]) - Math.max(page[1], view[1]);
  if (across <= 0 || down <= 0) return 0;
  return (across * down) / Math.max(1, Math.min(page[2] * page[3], view[2] * view[3]));
}

/** The page that fills the screen. Undefined when several do, as when somebody looks at them all. */
function pageAt(pages: readonly ReplayElement[], view: Box): ReplayElement | undefined {
  const there = pages.filter((p) => seen([p.x, p.y, p.width, p.height], view) > 0.5);
  return there.length === 1 ? there[0] : undefined;
}

/** What to call it: its own name, or the first words on it, or its number. */
function nameOf(page: ReplayElement, index: number, texts: readonly ReplayElement[]): string {
  const own = typeof page.name === "string" ? oneLine(page.name) : "";
  if (own) return own;
  const first = texts
    .filter((e) => e.frameId === page.id || inside(e, page))
    .sort((a, b) => a.y - b.y)
    .find((e) => saysSomething(String(e.text)));
  return first ? oneLine(String(first.text)) : `Page ${index + 1}`;
}
const inside = (e: ReplayElement, page: ReplayElement) =>
  e.x >= page.x && e.y >= page.y && e.x < page.x + page.width && e.y < page.y + page.height;

/** The pages in the order they were shown and the words in the order they were written. */
export function momentsOf(timeline: Timeline, durationMs: number): Moment[] {
  const end = timeline.end();
  const texts = end.filter((e) => e.type === "text" && typeof e.text === "string");
  const pages = pagesOf(end);
  const names = new Map(pages.map((p, i) => [p.id, nameOf(p, i, texts)]));
  const since = (p: ReplayElement) => timeline.drawnAt.get(p.id) ?? 0;

  const out: Moment[] = [];
  const turns = [...timeline.views.map((v) => v.t), ...pages.map(since)].sort((a, b) => a - b);
  let shown: string | undefined;
  let next: { id: string; t: number } | undefined;
  const settle = (until: number) => {
    if (!next || next.id === shown || until - next.t < STAY_MS) return;
    shown = next.id;
    out.push({ t: next.t, text: names.get(next.id)!, page: true });
  };
  for (const t of turns) {
    settle(t);
    const view = timeline.view(t);
    const page =
      view &&
      pageAt(
        pages.filter((p) => since(p) <= t),
        view,
      );
    if (!page) next = undefined;
    else if (next?.id !== page.id) next = { id: page.id, t };
  }
  settle(durationMs);

  for (const [id, text] of timeline.texts) {
    const t = timeline.drawnAt.get(id);
    if (t === undefined || timeline.meanwhile.has(id)) continue;
    if (saysSomething(text)) out.push({ t, text: oneLine(text), page: false });
  }
  return out.sort((a, b) => a.t - b.t || Number(b.page) - Number(a.page)).slice(0, MOST);
}
