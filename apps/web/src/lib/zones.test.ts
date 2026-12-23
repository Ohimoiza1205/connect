import { expect, test } from "vitest";
import { zoneChoices } from "./zones";

const label = (id: string) => zoneChoices(id).find((z) => z.id === id)?.label;

test("time zones carry the names people use", () => {
  expect(label("America/Chicago")).toBe("Chicago, Central Time");
  expect(label("Africa/Lagos")).toMatch(/^Lagos/);
  expect(label("America/New_York")).toBe("New York, Eastern Time");
});

test("a zone outside the list can still be chosen", () => {
  expect(label("UTC")).toBeTruthy();
});
