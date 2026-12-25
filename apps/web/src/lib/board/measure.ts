/** A ruler and a protractor to lay on a drawing, as pictures one can see through (D-095). */
export type Measure = { id: string; name: string; svg: string; width: number; height: number };

const LINE = 'stroke="#14171c" stroke-width="1.5" stroke-linecap="round" fill="none"';
const SEEN = 'fill="#dbe7fd" fill-opacity="0.5" stroke="#1d5bd6" stroke-width="1.5"';
// Adding 0 turns -0 into 0.
const r = (n: number) => Math.round(n * 100) / 100 + 0;

function picture(width: number, height: number, inner: string) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ` +
    `font-family="Inter, Arial, sans-serif" fill="#14171c" text-anchor="middle">${inner}</svg>`;
  return { svg, width, height };
}

/** Pixels from one number to the next. */
export const RULER_UNIT = 50;
export const RULER_LENGTH = 15;

function ruler() {
  const start = 20;
  const width = 2 * start + RULER_LENGTH * RULER_UNIT;
  let marks = "";
  let names = "";
  for (let i = 0; i <= RULER_LENGTH * 10; i++) {
    const x = r(start + (i * RULER_UNIT) / 10);
    marks += `M${x} 1V${i % 10 === 0 ? 24 : i % 5 === 0 ? 17 : 11}`;
    if (i % 10 === 0) names += `<text x="${x}" y="44" font-size="17">${i / 10}</text>`;
  }
  return picture(
    width,
    64,
    `<rect x="1" y="1" width="${width - 2}" height="62" rx="6" ${SEEN}/><path d="${marks}" ${LINE}/>${names}`,
  );
}

/** Where an angle is on a circle, counted from the right against the clock. */
export const onCircle = (cx: number, cy: number, radius: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [r(cx + radius * Math.cos(a)), r(cy - radius * Math.sin(a))] as const;
};

function protractor() {
  const R = 230;
  const [cx, cy] = [R + 2, R + 2];
  let marks = "";
  let names = "";
  for (let a = 0; a <= 180; a++) {
    const long = a % 10 === 0 ? 18 : a % 5 === 0 ? 13 : 8;
    marks += `M${onCircle(cx, cy, R, a).join(" ")}L${onCircle(cx, cy, R - long, a).join(" ")}`;
    // 0 and 180 stand on the line itself.
    if (a % 10 === 0 && a > 0 && a < 180) {
      const [x, y] = onCircle(cx, cy, R - 32, a);
      const [u, v] = onCircle(cx, cy, R - 54, a);
      names +=
        `<text x="${x}" y="${r(y + 5)}" font-size="14">${a}</text>` +
        `<text x="${u}" y="${r(v + 4)}" font-size="11" fill="#1d5bd6">${180 - a}</text>`;
    }
  }
  return picture(
    2 * R + 4,
    R + 26,
    `<path d="M2 ${cy}A${R} ${R} 0 0 1 ${2 * R + 2} ${cy}V${cy + 22}H2Z" ${SEEN}/>` +
      `<path d="${marks}M${cx - R} ${cy}H${cx + R}M${cx} ${cy - 14}V${cy + 14}" ${LINE}/>${names}`,
  );
}

export const MEASURES: readonly Measure[] = [
  { id: "ruler", name: "Ruler", ...ruler() },
  { id: "protractor", name: "Protractor", ...protractor() },
];
