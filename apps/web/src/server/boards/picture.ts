/**
 * A small picture of a whiteboard, drawn from what is on it: simple SVG shapes, no scripts, no
 * addresses. Made fresh from the board, so there is no second copy of a drawing to look after.
 */

import { pagesOf } from "@/components/board/view";

type Point = readonly [number, number];
export type DrawnElement = {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  opacity?: number;
  isDeleted?: boolean;
  points?: readonly Point[];
  text?: string;
  fontSize?: number;
  textAlign?: string;
  lineHeight?: number;
  fileId?: string | null;
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
    naturalWidth: number;
    naturalHeight: number;
  } | null;
  endArrowhead?: string | null;
  frameId?: string | null;
  locked?: boolean;
  customData?: Record<string, unknown>;
  /** When it was last changed, in milliseconds. */
  updated?: number;
};

/** Pictures bigger than this are shown as a grey area: a list of boards must stay light. */
const MAX_IMAGE = 400_000;
const MAX_IMAGES = 1_200_000;
const MAX_ELEMENTS = 3000;
/** How far apart two points of a line must be, in parts of the whole width, to be worth drawing. */
const DETAIL = 1 / 500;

const esc = (s: string) =>
  s
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);
const r = (n: number) => Math.round(n * 10) / 10;
/** Colours come from people's boards: only plain colour words and codes go through. */
const colour = (c: string | undefined) =>
  c && c !== "transparent" && /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(c) ? c : "none";

/**
 * A formula or graph from our own tools is an SVG of plain shapes (D-087). Any other SVG, or one
 * that holds more than shapes and words, is shown as a grey area like a picture that is too big.
 */
function plainShapes(data: string): boolean {
  const code = /^data:image\/svg\+xml;base64,([a-z0-9+/=]+)$/i.exec(data)?.[1];
  if (!code || code.length > MAX_IMAGE) return false;
  const svg = Buffer.from(code, "base64").toString("utf8");
  return (
    svg.startsWith("<svg ") &&
    !/<(?!\/?(svg|g|path|rect|text|clipPath)[\s>/])|\son|href|style|url\((?!#p\))/i.test(svg)
  );
}

function boundsOf(e: DrawnElement): [number, number, number, number] {
  const [x, y] = [num(e.x), num(e.y)];
  if (e.points?.length) {
    const xs = e.points.map((p) => x + num(p[0]));
    const ys = e.points.map((p) => y + num(p[1]));
    return [least(xs), least(ys), most(xs), most(ys)];
  }
  return [x, y, x + Math.abs(num(e.width)), y + Math.abs(num(e.height))];
}
const least = (n: number[]) => n.reduce((a, b) => Math.min(a, b), Infinity);
const most = (n: number[]) => n.reduce((a, b) => Math.max(a, b), -Infinity);

function pathOf(e: DrawnElement, step: number): string {
  const all = e.points ?? [];
  const kept: Point[] = [];
  all.forEach((p, i) => {
    const last = kept.at(-1);
    if (
      !last ||
      i === all.length - 1 ||
      Math.hypot(num(p[0]) - last[0], num(p[1]) - last[1]) >= step
    )
      kept.push([num(p[0]), num(p[1])]);
  });
  if (kept.length === 0) return "";
  const [first] = kept;
  // A single dot is still a dot.
  if (kept.length === 1) return `M${r(first![0])} ${r(first![1])}l.1 0`;
  return `M${kept.map((p) => `${r(p[0])} ${r(p[1])}`).join("L")}`;
}

function arrowHead(e: DrawnElement, width: number): string {
  const p = e.points ?? [];
  const end = p.at(-1);
  const from = p.at(-2);
  if (!end || !from) return "";
  const a = Math.atan2(num(end[1]) - num(from[1]), num(end[0]) - num(from[0]));
  const size = 8 + width * 4;
  const wing = (t: number) =>
    `${r(num(end[0]) - size * Math.cos(a + t))} ${r(num(end[1]) - size * Math.sin(a + t))}`;
  return `M${wing(0.45)}L${r(num(end[0]))} ${r(num(end[1]))}L${wing(-0.45)}`;
}

/** A photo, showing only the part that was kept when it was cropped. */
function photo(data: string, w: number, h: number, crop: DrawnElement["crop"]): string {
  const image = (iw: number, ih: number) =>
    `<image width="${r(iw)}" height="${r(ih)}" preserveAspectRatio="none" href="${data}"/>`;
  if (!crop) return image(w, h);
  const [cw, ch] = [num(crop.width), num(crop.height)];
  if (cw <= 0 || ch <= 0) return "";
  return (
    `<svg width="${r(w)}" height="${r(h)}" viewBox="${r(num(crop.x))} ${r(num(crop.y))} ${r(cw)} ${r(ch)}" ` +
    `preserveAspectRatio="none" overflow="hidden">${image(num(crop.naturalWidth), num(crop.naturalHeight))}</svg>`
  );
}

/** The latest things on a board that fit in one look together, or everything when it all does. */
function newestPart(all: [number, number, number, number][]) {
  const [w, h] = [1500, 1125];
  let box = all.at(-1)!;
  let from = all.length;
  while (from > 0) {
    const b = all[from - 1]!;
    const next: typeof box = [
      Math.min(box[0], b[0]),
      Math.min(box[1], b[1]),
      Math.max(box[2], b[2]),
      Math.max(box[3], b[3]),
    ];
    if (from < all.length && (next[2] - next[0] > w || next[3] - next[1] > h)) break;
    box = next;
    from--;
  }
  return all.slice(from);
}

/** Things that came onto a board together, such as a ready-made lesson, differ by less than this. */
const TOGETHER = 2000;

/**
 * The page that was worked on last. Of pages that came together it is the first one, because that
 * is how people know a lesson: by its beginning.
 */
function newestPage(drawn: readonly DrawnElement[]) {
  const pages = pagesOf(drawn);
  if (pages.length < 2) return null;
  const last = most(drawn.map((e) => num(e.updated)));
  const fresh = drawn.filter((e) => num(e.updated) >= last - TOGETHER).map(boundsOf);
  const page = pages.map(boundsOf).find(([x0, y0, x1, y1]) =>
    fresh.some((b) => {
      const [x, y] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    }),
  );
  return page ? [page] : null;
}

export function boardPicture(
  elements: readonly DrawnElement[],
  files: Record<string, { dataURL?: string }> = {},
  /** Everything, in full detail: for a picture that is given to people, not a small one. */
  full = false,
): string | null {
  const drawn = elements.filter((e) => !e.isDeleted).slice(full ? 0 : -MAX_ELEMENTS);
  if (drawn.length === 0) return null;
  const every = drawn.map(boundsOf);
  // On a board that has grown wide, everything at once would be specks: a small picture shows
  // the page or the part that was drawn last.
  const part = full ? every : newestPart(every);
  const all = part.length < every.length ? (newestPage(drawn) ?? part) : part;
  let [x0, y0] = [least(all.map((b) => b[0])), least(all.map((b) => b[1]))];
  const [x1, y1] = [most(all.map((b) => b[2])), most(all.map((b) => b[3]))];
  if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
  // Four by three, with some air, and a small sketch stays small.
  const w = Math.max(x1 - x0, 480) * 1.12;
  const h = Math.max(y1 - y0, 360) * 1.12;
  // Taller than that it would be a strip in the middle: to be read, it keeps its own shape.
  const pile = full && h > w * 0.75;
  const width = pile ? w * 0.95 : Math.max(w, (h * 4) / 3);
  const height = pile ? h / 1.12 + w * 0.05 : (width * 3) / 4;
  x0 = (x0 + x1) / 2 - width / 2;
  y0 = (y0 + y1) / 2 - height / 2;

  let imageBytes = 0;
  const out: string[] = [];
  for (const e of drawn) {
    const [x, y, ew, eh] = [num(e.x), num(e.y), num(e.width), num(e.height)];
    // Thin lines would vanish at this size.
    const line = Math.max(
      num(e.strokeWidth) * (e.type === "freedraw" ? 2.2 : 1),
      width / (full ? 900 : 330),
    );
    const stroke = colour(e.strokeColor);
    const fill = colour(e.backgroundColor);
    const paint =
      `stroke="${stroke}" stroke-width="${r(line)}" fill="${fill}"` +
      (fill !== "none" && e.fillStyle !== "solid" ? ' fill-opacity=".45"' : "") +
      (e.strokeStyle === "dashed"
        ? ` stroke-dasharray="${r(line * 4)}"`
        : e.strokeStyle === "dotted"
          ? ` stroke-dasharray="${r(line)} ${r(line * 2)}"`
          : "");
    let shape = "";
    if (e.type === "rectangle" || e.type === "frame")
      shape = `<rect width="${r(ew)}" height="${r(eh)}" rx="${r(Math.min(ew, eh, 160) * 0.08)}" ${paint}/>`;
    else if (e.type === "ellipse")
      shape = `<ellipse cx="${r(ew / 2)}" cy="${r(eh / 2)}" rx="${r(ew / 2)}" ry="${r(eh / 2)}" ${paint}/>`;
    else if (e.type === "diamond")
      shape = `<path d="M${r(ew / 2)} 0L${r(ew)} ${r(eh / 2)}L${r(ew / 2)} ${r(eh)}L0 ${r(eh / 2)}Z" ${paint}/>`;
    else if (e.type === "line" || e.type === "arrow" || e.type === "freedraw") {
      shape = `<path d="${pathOf(e, width * (full ? DETAIL / 6 : DETAIL))}" ${paint}/>`;
      if (e.type === "arrow" && e.endArrowhead !== null)
        shape += `<path d="${arrowHead(e, num(e.strokeWidth))}" fill="none" stroke="${stroke}" stroke-width="${r(line)}"/>`;
    } else if (e.type === "text") {
      const size = num(e.fontSize) || 20;
      const gap = size * (num(e.lineHeight) || 1.25);
      const [anchor, at] =
        e.textAlign === "center"
          ? ["middle", ew / 2]
          : e.textAlign === "right"
            ? ["end", ew]
            : ["start", 0];
      shape = `<text font-size="${r(size)}" fill="${stroke === "none" ? "#1e1e1e" : stroke}" text-anchor="${anchor}">${(
        e.text ?? ""
      )
        .slice(0, 2000)
        .split("\n")
        .slice(0, 60)
        .map((t, i) => `<tspan x="${r(at)}" y="${r(size * 0.95 + i * gap)}">${esc(t)}</tspan>`)
        .join("")}</text>`;
    } else if (e.type === "image") {
      const data = (e.fileId && files[e.fileId]?.dataURL) || "";
      const ok =
        (/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(data) ||
          plainShapes(data)) &&
        (full || (data.length < MAX_IMAGE && imageBytes + data.length < MAX_IMAGES));
      if (ok) imageBytes += data.length;
      shape = ok
        ? photo(data, ew, eh, e.crop)
        : `<rect width="${r(ew)}" height="${r(eh)}" fill="#e9ebef"/>`;
    }
    if (!shape) continue;
    const turn = num(e.angle)
      ? ` rotate(${r((num(e.angle) * 180) / Math.PI)} ${r(ew / 2)} ${r(eh / 2)})`
      : "";
    const see = e.opacity === undefined ? 100 : num(e.opacity);
    out.push(
      `<g transform="translate(${r(x)} ${r(y)})${turn}"${see < 100 ? ` opacity="${r(see / 10) / 10}"` : ""}>${shape}</g>`,
    );
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(x0)} ${r(y0)} ${r(width)} ${r(height)}" ` +
    `stroke-linecap="round" stroke-linejoin="round" font-family="Segoe Print, Bradley Hand, Comic Sans MS, sans-serif">` +
    `${out.join("")}</svg>`
  );
}
