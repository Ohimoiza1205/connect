import { describe, expect, it } from "vitest";
import {
  BLANK,
  GUEST_DONE,
  GUEST_HALF,
  GUEST_START,
  HATCH_PATHS,
  SLICE_PATHS,
  amount,
  applyEdits,
  describeDrawing,
  penPath,
  shadedCount,
  teacherNote,
} from "./drawing-model";

describe("home page drawing", () => {
  it("adds the visitor's quarter to the half that is already there", () => {
    const after = applyEdits(GUEST_HALF, { 1: "you" });
    expect(after).toEqual([null, "you", "guest", "guest"]);
    expect(amount(after)).toBe("three quarters");
    expect(applyEdits(after, { 1: null })).toEqual(GUEST_HALF);
  });

  it("lets the other person finish after the visitor shaded early", () => {
    const early = { 1: "you" } as const;
    expect(shadedCount(applyEdits(GUEST_START, early))).toBe(2);
    expect(shadedCount(applyEdits(GUEST_HALF, early))).toBe(3);
  });

  it("does not change the drawing it was given", () => {
    applyEdits(GUEST_HALF, { 0: "you" });
    expect(GUEST_HALF).toEqual([null, null, "guest", "guest"]);
  });

  it("has a note for every amount, and mentions pen work only when there is some", () => {
    let s = BLANK;
    const notes = new Set([teacherNote(s, 0)]);
    for (let i = 0; i < 4; i++) {
      s = applyEdits(s, { [i]: "you" });
      notes.add(teacherNote(s, 0));
    }
    expect(notes.size).toBe(5);
    expect(teacherNote(GUEST_DONE, 0)).not.toContain("thinking");
    expect(teacherNote(GUEST_DONE, 2)).toContain("thinking");
  });

  it("describes the picture in words", () => {
    expect(describeDrawing("Homework", GUEST_DONE, 1)).toBe(
      "Whiteboard titled Homework: a hand-drawn circle in quarters, three quarters shaded with 1 pen line.",
    );
    expect(shadedCount(GUEST_DONE)).toBe(3);
  });

  it("makes valid paths, also for a single tap of the pen", () => {
    for (const d of [...SLICE_PATHS, ...HATCH_PATHS]) expect(d).toMatch(/^M[-\d. LQZ]+$/);
    expect(penPath([{ x: 1, y: 2 }])).toBe("M1 2l0.1 0.1");
    expect(penPath([])).toBe("");
  });
});
