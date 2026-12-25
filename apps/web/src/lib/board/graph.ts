import { curveOf, lettersOf, type Values } from "./expression";

/** A graph of up to four curves, as a picture that stays sharp at any size (D-087). */
export type GraphPlan = { curves: string[]; reach: number; values?: Values };

export const CURVE_COLORS = ["#1d5bd6", "#c8302a", "#0f7b5f", "#8a3ffc"] as const;
export const REACHES = [5, 10, 20, 100] as const;
export const GRAPH_SIZE = 480;
const PAD = 14;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const r = (n: number) => Math.round(n * 100) / 100;

const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** x^2 as people write it. */
const pretty = (s: string) =>
  s
    .replace(/\^(\d+)/g, (_, n: string) => [...n].map((d) => RAISED[Number(d)]).join(""))
    .replace(/-/g, "−");

/** The pieces of a curve that are on the paper: a jump, or a gap, starts a new one. */
export function piecesOf(
  f: (x: number) => number,
  reach: number,
  steps = 600,
): [number, number][][] {
  const pieces: [number, number][][] = [];
  let now: [number, number][] = [];
  const end = () => {
    if (now.length > 1) pieces.push(now);
    now = [];
  };
  let before: number | null = null;
  for (let i = 0; i <= steps; i++) {
    const x = -reach + (2 * reach * i) / steps;
    const y = f(x);
    // Outside by more than the paper's own height: not drawn, and no line leads there.
    if (!Number.isFinite(y) || Math.abs(y) > reach * 3) {
      end();
      before = null;
      continue;
    }
    // From one end of the paper to the other in one step: tan(x) and 1/x jump there.
    if (before !== null && Math.abs(y - before) > reach * 1.9 && Math.sign(y) !== Math.sign(before))
      end();
    now.push([x, y]);
    before = y;
  }
  end();
  return pieces;
}

export function graphSvg(plan: GraphPlan): string {
  const { reach } = plan;
  const values = plan.values ?? {};
  const read = (typed: string) => curveOf(typed, false, true, values);
  const size = GRAPH_SIZE;
  const unit = (size - 2 * PAD) / (2 * reach);
  const X = (x: number) => r(size / 2 + x * unit);
  const Y = (y: number) => r(size / 2 - y * unit);
  const step = reach <= 5 ? 1 : reach <= 10 ? 1 : reach <= 20 ? 2 : 10;
  const named = reach <= 5 ? 1 : reach <= 10 ? 2 : reach <= 20 ? 5 : 20;
  let grid = "";
  let names = "";
  for (let n = -reach; n <= reach; n += step) {
    if (n !== 0) grid += `M${X(n)} ${PAD}V${size - PAD}M${PAD} ${Y(n)}H${size - PAD}`;
  }
  for (let n = -reach + (reach % named); n < reach; n += named) {
    if (n === 0) continue;
    const label = String(n).replace("-", "−");
    names +=
      `<text x="${X(n)}" y="${Y(0) + 15}" text-anchor="middle">${label}</text>` +
      `<text x="${X(0) - 6}" y="${Y(n) + 4}" text-anchor="end">${label}</text>`;
  }
  const mid = size / 2;
  const end = size - PAD / 2;
  const lines = plan.curves.slice(0, CURVE_COLORS.length).flatMap((typed, i) => {
    const f = read(typed);
    if (!f) return [];
    const d = piecesOf(f, reach)
      .map((p) => `M${p.map(([x, y]) => `${X(x)} ${Y(y)}`).join("L")}`)
      .join("");
    return [
      `<path d="${d}" stroke="${CURVE_COLORS[i]}" stroke-width="2.75" fill="none" clip-path="url(#p)"/>`,
    ];
  });
  const legend = plan.curves.slice(0, CURVE_COLORS.length).map((typed, i) => {
    if (!read(typed)) return "";
    const y = size + 20 + i * 22;
    const text = /=/.test(typed) ? typed.trim() : `y = ${typed.trim()}`;
    return (
      `<path d="M${PAD} ${y - 5}h22" stroke="${CURVE_COLORS[i]}" stroke-width="3"/>` +
      `<text x="${PAD + 32}" y="${y}" font-size="16" fill="#14171c">${esc(pretty(text.slice(0, 60)))}</text>`
    );
  });
  const moving = lettersOf(plan.curves.slice(0, CURVE_COLORS.length))
    .map((l) => `${l} = ${pretty(String(values[l] ?? 1))}`)
    .join(",  ");
  const rows = lines.length + (moving ? 1 : 0);
  const height = size + (rows > 0 ? 8 + rows * 22 : 0);
  // One line after the other, without a gap for one that cannot be read.
  let shown = 0;
  const legends = legend
    .map((l, i) => (l ? `<g transform="translate(0 ${(shown++ - i) * 22})">${l}</g>` : ""))
    .join("");
  const numbers = moving
    ? `<text x="${PAD + 32}" y="${size + 20 + lines.length * 22}" font-size="16" fill="#14171c">${moving}</text>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}" viewBox="0 0 ${size} ${height}" ` +
    `font-family="Inter, Arial, sans-serif" font-size="12" fill="#5b616c" stroke-linecap="round" stroke-linejoin="round">` +
    `<clipPath id="p"><rect x="${PAD}" y="${PAD}" width="${size - 2 * PAD}" height="${size - 2 * PAD}"/></clipPath>` +
    `<rect width="${size}" height="${height}" fill="#ffffff"/>` +
    `<path d="${grid}" stroke="#dfe3ea" stroke-width="1"/>` +
    `<path d="M${PAD / 2} ${mid}H${end}M${end - 7} ${mid - 5}L${end} ${mid}L${end - 7} ${mid + 5}` +
    `M${mid} ${size - PAD / 2}V${PAD / 2}M${mid - 5} ${PAD / 2 + 7}L${mid} ${PAD / 2}L${mid + 5} ${PAD / 2 + 7}" stroke="#14171c" stroke-width="1.6" fill="none"/>` +
    `${names}${lines.join("")}${legends}${numbers}</svg>`
  );
}
