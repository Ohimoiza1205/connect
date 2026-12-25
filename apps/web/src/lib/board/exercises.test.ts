import { describe, expect, it } from "vitest";
import { formulaPicture } from "@/components/board/tools/formula-picture";
import {
  exercises,
  exerciseSlides,
  fraction,
  plainMath,
  quizQuestion,
  TOPICS,
  type Exercise,
} from "./exercises";
import { isRight, readQuiz } from "@/lib/quiz";
import { calculate, curveOf } from "./expression";
import { SLIDE } from "./lessons";

/** The same throws every time. */
function throws(seed: number) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}
const sum = (text: string) =>
  calculate(
    text.replace(/\\frac\{(.*?)\}\{(.*?)\}/g, "(($1)/($2))").replaceAll("\\times", "*"),
    true,
  )!;
const first = (text: string) => Number(/-?\d+(\.\d+)?/.exec(text)![0]);
/** Every number in a question, without the ones that belong to a unit. */
const numbers = (text: string) => [...text.matchAll(/\d+(\.\d+)?/g)].map((m) => Number(m[0]));

/** Solves a question from its words alone, another way than it was made. */
const solve: Record<string, (e: Exercise) => void> = {
  fractions(e) {
    // Fractions are read as one thing each: a/b divided by c/d.
    const [, a, b, sign, c, d] = /^\\frac\{(\d+)\}\{(\d+)\} (\S+) \\frac\{(\d+)\}\{(\d+)\}$/.exec(
      e.math!,
    )!;
    const [x, y] = [Number(a) / Number(b), Number(c) / Number(d)];
    const is = { "+": x + y, "-": x - y, "\\times": x * y, "\\div": x / y }[sign!]!;
    expect(sum(e.answer)).toBeCloseTo(is, 9);
    expect(is).toBeGreaterThanOrEqual(0);
  },
  percentages(e) {
    const [a, b] = numbers(e.ask) as [number, number];
    const is = e.ask.startsWith("What")
      ? (a * b) / 100
      : a * (1 + ((e.ask.includes("up") ? 1 : -1) * b) / 100);
    expect(numbers(e.answer)[0]).toBeCloseTo(is, 6);
  },
  equations(e) {
    const [left, right] = e.math!.split(" = ").map((s) => curveOf(s)!);
    const x = first(e.answer);
    expect(left!(x)).toBeCloseTo(right!(x), 9);
    expect(left!(x + 1)).not.toBeCloseTo(right!(x + 1), 9);
  },
  quadratics(e) {
    const f = curveOf(e.math!.replace(" = 0", ""))!;
    const roots = e.answer.match(/-?\d+/g)!.map(Number);
    for (const x of roots) expect(f(x)).toBeCloseTo(0, 9);
    if (roots.length === 1) expect(f(roots[0]! + 1)).toBeCloseTo(f(roots[0]! - 1), 9);
  },
  "right-triangles"(e) {
    const [a, b] = numbers(e.ask) as [number, number];
    const is = e.ask.includes("one short") ? Math.sqrt(a * a - b * b) : Math.hypot(a, b);
    expect(first(e.answer)).toBeCloseTo(is, 9);
  },
  powers(e) {
    expect(Math.log(sum(e.answer))).toBeCloseTo(Math.log(sum(e.math!)), 6);
  },
  speed(e) {
    const [a, b, c] = numbers(e.ask) as [number, number, number];
    const is = e.ask.includes("acceleration") ? (b - a) / c : e.ask.includes("far") ? a * b : a / b;
    expect(first(e.answer)).toBe(is);
  },
  forces(e) {
    const [a, b, c] = numbers(e.ask) as [number, number, number];
    const is = e.ask.includes("Friction")
      ? (a - c) / b
      : e.ask.includes("What is the force")
        ? a * b
        : a / b;
    expect(first(e.answer)).toBe(is);
  },
  energy(e) {
    const [m, b] = numbers(e.ask) as [number, number];
    const is = e.ask.includes("kinetic")
      ? 0.5 * m * b ** 2
      : e.ask.includes("lifted")
        ? m * 10 * b
        : e.ask.includes("falls")
          ? Math.sqrt(2 * 10 * b)
          : b ** 2 / (2 * 10);
    expect(first(e.answer)).toBeCloseTo(is, 9);
  },
  circuits(e) {
    const [a, b, c] = numbers(e.ask) as [number, number, number];
    const is = e.ask.includes("series")
      ? c / (a + b)
      : e.ask.includes("power")
        ? a ** 2 * b
        : e.ask.includes("the voltage")
          ? a * b
          : a / b;
    expect(first(e.answer)).toBe(is);
  },
  waves(e) {
    const [a, b] = numbers(e.ask) as [number, number];
    const is = e.ask.includes("period") || e.ask.includes("travels") ? a / b : a * b;
    expect(first(e.answer)).toBeCloseTo(is, 6);
  },
  density(e) {
    const [a, b] = numbers(e.ask.replaceAll("cm³", "")) as [number, number];
    const is = e.ask.includes("cube")
      ? b / a ** 3
      : e.ask.startsWith("What is the mass")
        ? a * b
        : b / a;
    expect(first(e.answer)).toBe(is);
  },
};

describe.each(TOPICS.map((t) => [t.name, t] as const))("%s", (_, topic) => {
  it.each([
    ["easier", false],
    ["harder", true],
  ])("%s: every answer is right", (_, harder) => {
    const rand = throws(7);
    for (let i = 0; i < 60; i++)
      for (const e of exercises(topic, harder, 12, rand)) solve[topic.id]!(e);
  });
  it("asks nothing twice, and fits on its slides", () => {
    for (const harder of [false, true]) {
      const list = exercises(topic, harder, 12, throws(11));
      expect(new Set(list.map((e) => e.ask + e.math)).size).toBe(12);
      const { slides } = exerciseSlides(topic, list);
      expect(slides).toHaveLength(3);
      for (const p of slides.flatMap((s) => s.parts)) {
        if (p.kind === "say") {
          expect(p.text.split("\n").length, p.text).toBeLessThanOrEqual(2);
          expect(Math.max(...p.text.split("\n").map((l) => l.length))).toBeLessThanOrEqual(46);
        }
        if (p.kind === "answer") {
          expect(p.y + 92).toBeLessThan(SLIDE.height);
          // 24 pixels of air on each side of the answer, at the size it is drawn in.
          expect(formulaPicture(p.text)!.width * 1.4 * 0.62, p.text).toBeLessThan(p.width - 48);
        }
        if (p.kind === "formula")
          expect(420 + formulaPicture(p.text)!.width * 1.5 * 0.62, p.text).toBeLessThan(850);
      }
    }
  });
});

it("becomes a quiz that grades itself, with the same answers", () => {
  const rand = throws(5);
  for (const topic of TOPICS)
    for (const harder of [false, true])
      for (const e of exercises(topic, harder, 40, rand)) {
        const q = quizQuestion(topic, e);
        const made = readQuiz({
          questions: [
            {
              id: "a",
              kind: "number" in q ? "number" : "short",
              text: q.text,
              points: 1,
              ...("number" in q ? { number: q.number } : { words: q.words }),
            },
          ],
        });
        if ("error" in made) throw new Error(`${q.text}: ${made.error}`);
        const numbers = e.answer.match(/-?\d+(\.\d+)?/g)!.map(Number);
        const own =
          topic.id === "fractions"
            ? e.answer
            : topic.id === "powers"
              ? String(numbers[1])
              : e.math
                ? String(Math.max(...numbers))
                : String(numbers[0]);
        expect(isRight(made.quiz.questions[0]!, own), `${q.text} ${own}`).toBe(true);
        expect(isRight(made.quiz.questions[0]!, `${own}1`)).toBe(false);
        expect(q.text).not.toMatch(/\\|undefined|NaN/);
      }
  const fractions = TOPICS[0]!;
  expect(quizQuestion(fractions, { ask: "", math: "x", answer: "17/12" })).toMatchObject({
    words: ["17/12", "17 / 12", "1 5/12"],
  });
});

it("writes fractions in lowest terms, and formulas in words for a list", () => {
  expect(fraction(6, 8)).toBe("3/4");
  expect(fraction(-2, 4)).toBe("-1/2");
  expect(fraction(8, 4)).toBe("2");
  expect(fraction(0, 6)).toBe("0");
  expect(plainMath("5 \\text{ m/s}^2")).toBe("5 m/s²");
  expect(plainMath("2^(10)")).toBe("2¹⁰");
  expect(plainMath("\\frac{2}{3} \\times \\frac{1}{4}")).toBe("2/3 × 1/4");
  expect(plainMath("x^2 - 5x")).toBe("x² − 5x");
});
