import { expect, test } from "vitest";
import { best, cleanQuery, closeness, snippet } from "./rank";

test("a search needs 2 to 60 characters", () => {
  expect(cleanQuery("  a ")).toBeNull();
  expect(cleanQuery(" al  gebra ")).toBe("al gebra");
  expect(cleanQuery("x".repeat(61))).toBeNull();
  expect(cleanQuery({ $ne: "" })).toBeNull();
});

test("closest first, then newest first", () => {
  expect(closeness("Maya Chen", "ma")).toBe(0);
  expect(closeness("Tomas Maier", "ma")).toBe(1);
  expect(closeness("Emma", "ma")).toBe(2);
  const rows = ["Emma", "Tomas Maier", "Maya", "Max"].map((title) => ({ title }));
  expect(best(rows, "ma", 3).map((r) => r.title)).toEqual(["Maya", "Max", "Tomas Maier"]);
});

test("a snippet shows the words that were found", () => {
  const long = `${"before ".repeat(20)}pendulum ${"after ".repeat(20)}`;
  expect(snippet(long, "pendulum")).toMatch(/^\.\.\..*pendulum.*\.\.\.$/);
  expect(snippet("short one", "one")).toBe("short one");
});
