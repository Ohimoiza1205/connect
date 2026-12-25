import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formulaPicture } from "@/components/board/tools/formula-picture";
import { curveOf } from "./expression";
import { LESSONS, lessonOf, SLIDE } from "./lessons";

describe.each(LESSONS.map((l) => [l.name, l] as const))("%s", (_, lesson) => {
  const parts = lesson.slides.flatMap((s) => s.parts);
  it("has a picture for the list", () => {
    const file = path.join(process.cwd(), "public/media/lessons", `${lesson.id}.webp`);
    expect(existsSync(file)).toBe(true);
  });
  it("has formulas and curves that can be drawn", () => {
    for (const p of parts) {
      if (p.kind === "formula" || (p.kind === "answer" && p.formula))
        expect(formulaPicture(p.text), p.text).not.toBeNull();
      if (p.kind === "graph") for (const c of p.curves) expect(curveOf(c), c).not.toBeNull();
    }
  });
  it("stays on its slides", () => {
    for (const p of parts) {
      const at = p.kind === "path" ? p.at : [[p.x, p.y] as [number, number]];
      for (const [x, y] of at) {
        expect(x).toBeGreaterThanOrEqual(40);
        expect(x).toBeLessThanOrEqual(SLIDE.width - 40);
        expect(y).toBeGreaterThanOrEqual(80);
        expect(y).toBeLessThanOrEqual(SLIDE.height - 60);
      }
    }
  });
});

it("finds a lesson only by its own name", () => {
  expect(lessonOf("forces")?.name).toBe("Forces");
  expect(lessonOf(["forces"])).toBeUndefined();
  expect(lessonOf("nothing")).toBeUndefined();
});
