import type { Lesson, Part } from "./lessons";

/**
 * Practice questions with new numbers every time, and answers that are worked out here (D-095). The
 * numbers are chosen so that every answer can be found without a calculator.
 */
export type Exercise = {
  /** The question in words, or what to do with `math`. */
  ask: string;
  math?: string;
  answer: string;
};
type Rand = () => number;
type Make = (r: Dice, harder: boolean) => Exercise;
export type Topic = { id: string; name: string; subject: "Math" | "Physics"; make: Make };

/** Throws that a test can repeat. */
class Dice {
  constructor(private readonly rand: Rand) {}
  /** A whole number from one to the other, both included. */
  whole(from: number, to: number): number {
    return from + Math.floor(this.rand() * (to - from + 1));
  }
  one<T>(of: readonly T[]): T {
    return of[this.whole(0, of.length - 1)]!;
  }
  /** Above or below zero, never zero. */
  signed(to: number): number {
    return this.whole(1, to) * this.one([1, -1]);
  }
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** A fraction in its lowest terms. */
export function fraction(top: number, bottom: number): string {
  const by = gcd(top, bottom) * Math.sign(bottom);
  const [t, b] = [top / by, bottom / by];
  if (b === 1) return `${t}`;
  return `${t < 0 ? "-" : ""}${Math.abs(t)}/${b}`;
}
/** A fraction the way it is written by hand. */
const over = (top: string | number, bottom: string | number) => `\\frac{${top}}{${bottom}}`;
const tidy = (n: number) => String(Math.round(n * 1000) / 1000);
const unit = (n: number, name: string) => `${tidy(n)} \\text{ ${name}}`;
/** "3x", "x", "-x": a number before a letter. */
const times = (n: number, letter: string) => `${n === 1 ? "" : n === -1 ? "-" : n}${letter}`;
/** " + 3" or " - 3", and nothing for zero. */
const plus = (n: number, letter = "") =>
  n === 0 ? "" : ` ${n < 0 ? "-" : "+"} ${letter ? times(Math.abs(n), letter) : Math.abs(n)}`;

const TRIPLES = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [9, 12, 15],
  [8, 15, 17],
  [12, 16, 20],
  [7, 24, 25],
  [15, 20, 25],
  [10, 24, 26],
  [20, 21, 29],
] as const;

export const TOPICS: readonly Topic[] = [
  {
    id: "fractions",
    name: "Fractions",
    subject: "Math",
    make(r, harder) {
      let [b, d] = [r.whole(2, harder ? 9 : 6), r.whole(2, harder ? 9 : 6)];
      // In lowest terms from the start.
      const below = (n: number) =>
        r.one(Array.from({ length: n - 1 }, (_, i) => i + 1).filter((m) => gcd(m, n) === 1));
      let [a, c] = [below(b), below(d)];
      const sign = harder ? r.one(["-", "times", "div"] as const) : "+";
      // The larger one first, so that taking away leaves something.
      if (sign === "-" && a * d < c * b) [a, b, c, d] = [c, d, a, b];
      const answer = {
        "+": () => fraction(a * d + c * b, b * d),
        "-": () => fraction(a * d - c * b, b * d),
        times: () => fraction(a * c, b * d),
        div: () => fraction(a * d, b * c),
      }[sign]();
      const written = { "+": "+", "-": "-", times: "\\times", div: "\\div" }[sign];
      return { ask: "Work out", math: `${over(a, b)} ${written} ${over(c, d)}`, answer };
    },
  },
  {
    id: "percentages",
    name: "Percentages",
    subject: "Math",
    make(r, harder) {
      const p = r.one([5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
      const n = r.whole(2, 20) * 20;
      if (!harder) return { ask: `What is ${p}% of ${n}?`, answer: tidy((n * p) / 100) };
      const up = r.one([true, false]);
      return {
        ask: up
          ? `A price of $${n} goes up by ${p}%. What is the new price?`
          : `A price of $${n} is cut by ${p}%. What is the new price?`,
        answer: `\\$${tidy(n + ((up ? 1 : -1) * n * p) / 100)}`,
      };
    },
  },
  {
    id: "equations",
    name: "Equations",
    subject: "Math",
    make(r, harder) {
      const x = harder ? r.signed(9) : r.whole(1, 12);
      const a = r.whole(2, 9);
      const b = r.signed(12);
      if (!harder)
        return { ask: "Find x", math: `${a}x${plus(b)} = ${a * x + b}`, answer: `x = ${x}` };
      const c = r.one([1, 2, 3, 4, 5, 6].filter((n) => n !== a));
      return {
        ask: "Find x",
        math: `${a}x${plus(b)} = ${times(c, "x")}${plus((a - c) * x + b)}`,
        answer: `x = ${x}`,
      };
    },
  },
  {
    id: "quadratics",
    name: "Quadratic equations",
    subject: "Math",
    make(r, harder) {
      const p = harder ? r.signed(8) : r.whole(1, 7);
      const q = harder ? r.signed(8) : r.whole(1, 7);
      const a = harder ? r.whole(1, 3) : 1;
      const [low, high] = [Math.min(p, q), Math.max(p, q)];
      return {
        ask: "Find x",
        math: `${times(a, "x^2")}${plus(-a * (p + q), "x")}${plus(a * p * q)} = 0`,
        answer: low === high ? `x = ${low}` : `x = ${low} \\text{ or } x = ${high}`,
      };
    },
  },
  {
    id: "right-triangles",
    name: "Right triangles",
    subject: "Math",
    make(r, harder) {
      const [a, b, c] = r.one(TRIPLES);
      const [one, other] = r.one([
        [a, b],
        [b, a],
      ] as const);
      return harder
        ? {
            ask: `Right triangle: longest side ${c} cm, one short side ${one} cm. The other short side?`,
            answer: unit(other, "cm"),
          }
        : {
            ask: `Right triangle: short sides ${one} cm and ${other} cm. The longest side?`,
            answer: unit(c, "cm"),
          };
    },
  },
  {
    id: "powers",
    name: "Powers",
    subject: "Math",
    make(r, harder) {
      const base = r.one([2, 3, 5, 7, 10]);
      const [m, n] = [r.whole(2, 7), r.whole(2, 7)];
      const ask = "Write as one power";
      if (!harder)
        return { ask, math: `${base}^${m} \\times ${base}^${n}`, answer: `${base}^(${m + n})` };
      const k = r.whole(2, m + n - 2);
      return r.one([true, false])
        ? {
            ask,
            math: over(`${base}^${m} \\times ${base}^${n}`, `${base}^${k}`),
            answer: `${base}^(${m + n - k})`,
          }
        : { ask, math: `(${base}^${m})^${n}`, answer: `${base}^(${m * n})` };
    },
  },
  {
    id: "speed",
    name: "Speed and acceleration",
    subject: "Physics",
    make(r, harder) {
      const t = r.whole(2, 10);
      if (harder) {
        const [u, a] = [r.whole(0, 12), r.whole(1, 6)];
        return {
          ask: `A car goes from ${u} m/s to ${u + a * t} m/s in ${t} s. What is its acceleration?`,
          answer: `${a} \\text{ m/s}^2`,
        };
      }
      const v = r.whole(2, 25);
      return r.one([
        {
          ask: `A bike covers ${v * t} m in ${t} s. What is its speed?`,
          answer: unit(v, "m/s"),
        },
        { ask: `A runner keeps ${v} m/s for ${t} s. How far is that?`, answer: unit(v * t, "m") },
      ]);
    },
  },
  {
    id: "forces",
    name: "Forces",
    subject: "Physics",
    make(r, harder) {
      const [m, a] = [r.whole(2, 12), r.whole(2, 9)];
      if (harder) {
        const f = r.whole(2, 20);
        return {
          ask: `A force of ${m * a + f} N pulls a box of ${m} kg. Friction is ${f} N. What is the acceleration?`,
          answer: `${a} \\text{ m/s}^2`,
        };
      }
      return r.one([
        {
          ask: `A box of ${m} kg speeds up at ${a} m/s\u00b2. What is the force?`,
          answer: unit(m * a, "N"),
        },
        {
          ask: `A force of ${m * a} N acts on ${m} kg. What is the acceleration?`,
          answer: `${a} \\text{ m/s}^2`,
        },
      ]);
    },
  },
  {
    id: "energy",
    name: "Energy",
    subject: "Physics",
    make(r, harder) {
      const m = r.whole(1, 10) * 2;
      if (harder) {
        const v = r.one([10, 20, 30, 40]);
        const h = (v * v) / 20;
        return r.one([
          {
            ask: `A ball of ${m} kg falls ${h} m from rest. g = 10 m/s\u00b2. How fast is it then?`,
            answer: unit(v, "m/s"),
          },
          {
            ask: `A ball of ${m} kg goes straight up at ${v} m/s. g = 10 m/s\u00b2. How high does it get?`,
            answer: unit(h, "m"),
          },
        ]);
      }
      const v = r.whole(2, 10);
      const h = r.whole(2, 15);
      return r.one([
        {
          ask: `${m} kg moves at ${v} m/s. What is its kinetic energy?`,
          answer: unit((m * v * v) / 2, "J"),
        },
        {
          ask: `${m} kg is lifted ${h} m. g = 10 m/s\u00b2. How much potential energy does it gain?`,
          answer: unit(m * 10 * h, "J"),
        },
      ]);
    },
  },
  {
    id: "circuits",
    name: "Electric circuits",
    subject: "Physics",
    make(r, harder) {
      const [i, ohm] = [r.whole(1, 6), r.whole(2, 12)];
      if (harder) {
        const more = r.whole(2, 12);
        return r.one([
          {
            ask: `${ohm} \u03a9 and ${more} \u03a9 are in series on ${i * (ohm + more)} V. What is the current?`,
            answer: unit(i, "A"),
          },
          {
            ask: `A current of ${i} A flows through ${ohm} \u03a9. What is the power?`,
            answer: unit(i * i * ohm, "W"),
          },
        ]);
      }
      return r.one([
        {
          ask: `${i * ohm} V is across ${ohm} \u03a9. What is the current?`,
          answer: unit(i, "A"),
        },
        {
          ask: `${i} A flows through ${ohm} \u03a9. What is the voltage?`,
          answer: unit(i * ohm, "V"),
        },
        {
          ask: `${i * ohm} V drives a current of ${i} A. What is the resistance?`,
          answer: `${ohm} \\Omega`,
        },
      ]);
    },
  },
  {
    id: "waves",
    name: "Waves",
    subject: "Physics",
    make(r, harder) {
      const [f, long] = [r.whole(2, 20), r.whole(2, 12)];
      if (harder) {
        const t = r.one([0.01, 0.02, 0.05, 0.1, 0.2]);
        return {
          ask: `A wave has a wavelength of ${long} m and a period of ${t} s. How fast does it travel?`,
          answer: unit(long / t, "m/s"),
        };
      }
      return r.one([
        {
          ask: `A wave has a frequency of ${f} Hz and a wavelength of ${long} m. How fast does it travel?`,
          answer: unit(f * long, "m/s"),
        },
        {
          ask: `A wave travels at ${f * long} m/s with a frequency of ${f} Hz. What is its wavelength?`,
          answer: unit(long, "m"),
        },
      ]);
    },
  },
  {
    id: "density",
    name: "Density",
    subject: "Physics",
    make(r, harder) {
      const [d, v] = [r.whole(2, 12), r.whole(2, 20)];
      const per = `${d} g/cm\u00b3`;
      if (harder) {
        const side = r.one([2, 3, 4, 5]);
        return {
          ask: `A cube with sides of ${side} cm has a mass of ${d * side ** 3} g. What is its density?`,
          answer: `${d} \\text{ g/cm}^3`,
        };
      }
      return r.one([
        {
          ask: `${v} cm\u00b3 of a metal has a mass of ${d * v} g. What is its density?`,
          answer: `${d} \\text{ g/cm}^3`,
        },
        { ask: `What is the mass of ${v} cm\u00b3 with ${per}?`, answer: unit(d * v, "g") },
      ]);
    },
  },
];

/** Questions about one thing, none of them twice. */
export function exercises(
  topic: Topic,
  harder: boolean,
  count: number,
  rand: Rand = Math.random,
): Exercise[] {
  const dice = new Dice(rand);
  const found = new Map<string, Exercise>();
  for (let i = 0; found.size < count && i < count * 50; i++) {
    const e = topic.make(dice, harder);
    found.set(`${e.ask} ${e.math ?? ""}`, e);
  }
  return [...found.values()];
}

/** The words of a formula, for a list: "2/3 × 1/4", "x² + 5x = 0". */
export const plainMath = (math: string) =>
  math
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, top: string, bottom: string) =>
      /\\/.test(top) ? `(${top}) / ${bottom}` : `${top}/${bottom}`,
    )
    .replaceAll("\\times", "\u00d7")
    .replaceAll("\\div", "\u00f7")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replaceAll("\\Omega", "\u03a9")
    .replaceAll("\\$", "$")
    .replace(/\^\(?(\d+)\)?/g, (_, n: string) =>
      [...n]
        .map((d) => "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[+d])
        .join(""),
    )
    .replaceAll("-", "\u2212")
    .replace(/ {2,}/g, " ");

export const PER_SLIDE = 4;
const WIDE = 44;
/** Lines of a question that end before the answer begins. */
function lines(text: string): string[] {
  const out = [""];
  // A number stays with its unit.
  const words = text
    .replace(/g = 10 /g, "g~=~10~")
    .replace(/(\d) (?=[a-z\u03a9]*[A-Z\u03a9]|(m|s|kg|g|cm)\b)/g, "$1~");
  for (const word of words.split(" ")) {
    const last = out.at(-1)!;
    if (last && last.length + word.length >= WIDE) out.push(word);
    else out[out.length - 1] = last ? `${last} ${word}` : word;
  }
  return out.map((l) => l.replaceAll("~", " "));
}

/** The questions as slides, each answer under a cover. */
export function exerciseSlides(topic: Topic, list: readonly Exercise[]): Lesson {
  const slides = [];
  for (let from = 0; from < list.length; from += PER_SLIDE) {
    const page = from / PER_SLIDE + 1;
    const parts = list.slice(from, from + PER_SLIDE).flatMap((e, i): Part[] => {
      const middle = 202 + i * 130;
      const said = lines(e.ask);
      const text = (x: number, words: string[]): Part => ({
        kind: "say",
        x,
        y: middle - words.length * 19,
        text: words.join("\n"),
        size: 30,
      });
      return [
        text(64, [`${from + i + 1}.`]),
        ...(e.math
          ? [
              text(120, said),
              { kind: "formula", x: 420, y: middle, text: e.math, scale: 1.5 } as Part,
            ]
          : [text(120, said)]),
        {
          kind: "answer",
          x: 860,
          y: middle - 46,
          width: 356,
          text: e.answer,
          formula: true,
        },
      ];
    });
    slides.push({ title: page > 1 ? `${topic.name}, page ${page}` : topic.name, parts });
  }
  return { id: `practice-${topic.id}`, name: topic.name, subject: topic.subject, slides };
}

/** A question of a quiz that grades itself: what to ask, and the number or words that are right. */
export function quizQuestion(
  topic: Topic,
  e: Exercise,
): { text: string } & ({ number: number } | { words: string[] }) {
  const math = e.math ? plainMath(e.math) : "";
  if (topic.id === "fractions") {
    const [top, bottom] = e.answer.split("/").map(Number) as [number, number | undefined];
    const words = [e.answer];
    if (bottom) {
      words.push(`${top} / ${bottom}`);
      if (top > bottom) words.push(`${Math.floor(top / bottom)} ${top % bottom}/${bottom}`);
    }
    return { text: `${math} = ? Answer in lowest terms, like 3/4.`, words };
  }
  if (topic.id === "powers") {
    const [base, power] = e.answer.replace(/[()]/g, "").split("^") as [string, string];
    return {
      text: `${math} is one power of ${base}. What is its exponent?`,
      number: Number(power),
    };
  }
  if (e.math) {
    const roots = e.answer.match(/-?\d+/g)!.map(Number);
    return {
      text: roots.length > 1 ? `${math}. What is the larger x?` : `${math}. What is x?`,
      number: Math.max(...roots),
    };
  }
  const said = plainMath(e.answer);
  const [, number, unit] = /^\$?(\u2212?[\d.]+) ?(.*)$/.exec(said)!;
  return {
    text: unit ? `${e.ask} Answer in ${unit}.` : e.ask,
    number: Number(number!.replace("\u2212", "-")),
  };
}
