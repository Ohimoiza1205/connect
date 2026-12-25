import { describe, expect, it } from "vitest";
import { DIAGRAMS } from "@/lib/board/diagrams";
import { TOPICS } from "@/lib/board/exercises";
import { LESSONS } from "@/lib/board/lessons";
import { TEMPLATES } from "@/components/board/tools/templates";
import { productBySlug } from "./products";

// The numbers on the website are the numbers in the app.
describe("whiteboard product page", () => {
  const board = productBySlug("whiteboard")!;
  const said = [...board.items, ...board.shows.map((s) => `${s.name}: ${s.text}`)].join("\n");

  it("counts what is there", () => {
    expect(said).toContain(`${LESSONS.length} ready-made lessons`);
    expect(said).toContain(`Ready-made lessons: ${LESSONS.length} in math and physics.`);
    expect(said).toContain(`Practice questions on ${TOPICS.length} topics`);
    expect(said).toContain(`${DIAGRAMS.flatMap((d) => d.items).length} diagrams`);
    expect(said).toContain(`${TEMPLATES.length} templates`);
  });
});
