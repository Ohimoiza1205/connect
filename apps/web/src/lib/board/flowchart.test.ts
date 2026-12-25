import { describe, expect, it } from "vitest";
import { flowOf, MAX_STEPS, placeFlow } from "./flowchart";

const said = (typed: string) => {
  const f = flowOf(typed)!;
  return f.links.map((l) => `${f.steps[l.from]!.text} -${l.label}-> ${f.steps[l.to]!.text}`);
};

describe("a flowchart from lines", () => {
  it("joins steps in their order", () => {
    expect(said("1. Wake up\n2. Eat\n3. Go")).toEqual(["Wake up --> Eat", "Eat --> Go"]);
  });
  it("splits at a question and comes together again", () => {
    const typed = "Start\nIs it raining?\n  Yes: Take an umbrella\n  No: Take a hat\nGo out";
    expect(said(typed)).toEqual([
      "Start --> Is it raining?",
      "Is it raining? -Yes-> Take an umbrella",
      "Is it raining? -No-> Take a hat",
      "Take an umbrella --> Go out",
      "Take a hat --> Go out",
    ]);
    // Without spaces in front it means the same.
    expect(said(typed.replace(/\n +/g, "\n"))).toEqual(said(typed));
  });
  it("goes back to a step that was there before", () => {
    expect(said("Measure\nTwice the same?\n  No: Measure\n  Yes: Write it down")).toEqual([
      "Measure --> Twice the same?",
      "Twice the same? -No-> Measure",
      "Twice the same? -Yes-> Write it down",
    ]);
  });
  it("goes straight on when only one answer is given", () => {
    expect(said("Hot?\n  Yes: Wait\nTouch it")).toEqual([
      "Hot? -Yes-> Wait",
      "Wait --> Touch it",
      "Hot? --> Touch it",
    ]);
  });
  it("lets an answer have steps of its own", () => {
    expect(said("Ok?\n  Yes: A\n    B\n  No: C\nEnd")).toEqual([
      "Ok? -Yes-> A",
      "A --> B",
      "Ok? -No-> C",
      "B --> End",
      "C --> End",
    ]);
  });
  it("reads arrows and copied flowcharts", () => {
    expect(said("Seed -> Plant -> Flower\nFlower -> Seed")).toEqual([
      "Seed --> Plant",
      "Plant --> Flower",
      "Flower --> Seed",
    ]);
    const copied = "flowchart TD\nA[Start] --> B{Sure?}\nB -->|Yes| C(Do it)\nB -- No --> A;";
    expect(said(copied)).toEqual(["Start --> Sure?", "Sure? -Yes-> Do it", "Sure? -No-> Start"]);
    expect(flowOf(copied)!.steps.map((s) => s.ask)).toEqual([false, true, false]);
  });
  it("is nothing without words, and has an end", () => {
    expect(flowOf(" \n\n")).toBeNull();
    const many = Array.from({ length: 100 }, (_, i) => `Step ${i}`).join("\n");
    expect(flowOf(many)!.steps).toHaveLength(MAX_STEPS);
  });
});

describe("where everything stands", () => {
  const typed =
    "Start\nKnow the force?\n  Yes: Find the mass\n  No: Draw all forces\n    Add them up\n    Zero?\n      Yes: It keeps its speed\n      No: Draw all forces\nWork out a\nCheck the units";
  it("no box touches another, and nothing is placed at no number", () => {
    const { steps, links } = placeFlow(flowOf(typed)!);
    for (const [i, a] of steps.entries())
      for (const b of steps.slice(i + 1))
        expect(
          a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y,
        ).toBe(true);
    for (const l of links) expect(l.points.flat().every(Number.isFinite)).toBe(true);
  });
  it("a chain is one straight line", () => {
    const { links } = placeFlow(flowOf("A\nSomething longer\nC")!);
    expect(links.map((l) => l.points.length)).toEqual([2, 2]);
  });
  it("a step that leads to itself does not hang", () => {
    expect(placeFlow(flowOf("A -> A")!).links).toHaveLength(1);
  });
});
