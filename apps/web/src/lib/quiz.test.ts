import { describe, expect, it } from "vitest";
import {
  answerText,
  asked,
  cleanAnswers,
  isRight,
  markQuiz,
  numberFrom,
  quizTotal,
  readQuiz,
  type Question,
  type Quiz,
} from "./quiz";
import { readRubric, rubricPoints, rubricTotal } from "./rubric";

const q = (part: Partial<Question>): Question => ({
  id: "a",
  kind: "choice",
  text: "?",
  points: 2,
  options: [],
  right: [],
  words: [],
  number: null,
  within: 0,
  ...part,
});
const made: Quiz = {
  show: "now",
  shuffle: true,
  questions: [
    q({ id: "a", options: ["1", "2", "3", "4"], right: [1] }),
    q({ id: "b", kind: "choices", options: ["x", "y", "z"], right: [0, 2] }),
    q({ id: "c", kind: "short", words: ["Paris", "City of Paris"] }),
    q({ id: "d", kind: "number", number: 3.5, within: 0.1 }),
    q({ id: "e", kind: "long", points: 5 }),
  ],
};

describe("quizzes", () => {
  it("marks what a machine can mark, and leaves the rest", () => {
    const parts = markQuiz(made, { a: [1], b: [0, 2], c: " paris. ", d: "3,6", e: "Because." });
    expect(parts).toEqual({ a: 2, b: 2, c: 2, d: 2 });
    expect(quizTotal(made, parts)).toBeNull();
    expect(quizTotal(made, { ...parts, e: 3.5 })).toBe(11.5);
    // Nothing written needs nobody to read it.
    expect(markQuiz(made, {})).toEqual({ a: 0, b: 0, c: 0, d: 0, e: 0 });
  });
  it("is strict about several answers", () => {
    expect(isRight(made.questions[1]!, [0])).toBe(false);
    expect(isRight(made.questions[1]!, [0, 1, 2])).toBe(false);
  });
  it("reads numbers as people write them", () => {
    expect(numberFrom("1 000,5")).toBe(1000.5);
    expect(numberFrom("\u22122")).toBe(-2);
    for (const s of ["", "3 apples", "1.2.3", "1e5", "Infinity"]) expect(numberFrom(s)).toBeNull();
    expect(isRight(q({ kind: "number", number: 0.3 }), "0.30000000001")).toBe(true);
  });
  it("never tells a student what is right, and keeps their order", () => {
    const seen = asked(made, "student-1");
    expect(JSON.stringify(seen)).not.toMatch(/right|words|within|Paris/);
    expect(seen).toEqual(asked(made, "student-1"));
    expect(seen[0]!.options.map((o) => o.at).sort()).toEqual([0, 1, 2, 3]);
    const orders = new Set(
      Array.from({ length: 20 }, (_, i) =>
        asked(made, `s${i}`)[0]!
          .options.map((o) => o.at)
          .join(""),
      ),
    );
    expect(orders.size).toBeGreaterThan(5);
  });
  it("takes only answers that fit", () => {
    expect(
      cleanAnswers(made, { b: [2, 0, 9, "1", 0], a: [3, 1], c: "", zz: "x", e: "yes", d: [1] }),
    ).toEqual({ a: [1], b: [0, 2], e: "yes" });
    expect(cleanAnswers(made, null)).toEqual({});
    expect(Object.keys(cleanAnswers(made, { e: "1", a: [0] }))).toEqual(["a", "e"]);
  });
  it("says what is missing in a question", () => {
    const one = (part: Partial<Question>) => readQuiz({ questions: [q(part)] });
    expect(one({ text: " " })).toEqual({ error: "Question 1: write what you want to ask." });
    expect(one({ options: ["1", ""], right: [0] })).toHaveProperty("error");
    expect(one({ options: ["1", "2"] })).toHaveProperty("error");
    expect(readQuiz({ questions: [] })).toHaveProperty("error");
    expect(readQuiz("x")).toHaveProperty("error");
    // An empty line is dropped, and the right one stays the right one.
    const r = one({ options: ["", "4", "5"], right: [2] });
    expect("quiz" in r && r.quiz.questions[0]).toMatchObject({ options: ["4", "5"], right: [1] });
    expect(answerText(made.questions[1]!, [0, 2])).toBe("x, z");
  });
});

describe("rubrics", () => {
  const level = (name: string, points: number) => ({ name, points });
  it("adds up the levels", () => {
    const r = readRubric([
      { id: "a", title: "Ideas", levels: [level("Weak", 1), level("Strong", 5), level("", 9)] },
      { id: "b", title: "Spelling", levels: [level("Good", 3), level("Poor", 0)] },
      { id: "c", title: "", levels: [] },
    ]);
    if (!("rubric" in r) || !r.rubric) throw new Error("no rubric");
    expect(r.rubric[0]!.levels[0]!.name).toBe("Strong");
    expect(rubricPoints(r.rubric)).toBe(8);
    expect(rubricTotal(r.rubric, { a: 0 })).toBeNull();
    expect(rubricTotal(r.rubric, { a: 1, b: 0 })).toBe(4);
  });
  it("wants a title and two levels", () => {
    expect(readRubric([{ id: "a", title: "Ideas", levels: [level("Ok", 1)] }])).toHaveProperty(
      "error",
    );
    expect(readRubric([])).toEqual({ rubric: null });
  });
});
