import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ALERT_ADVICE } from "./advice";

describe("advice for alerts", () => {
  it("exists for every kind of alert the rules can raise", () => {
    const rules = readFileSync(path.join(__dirname, "..", "ops", "rules.ts"), "utf8");
    const kinds = [...rules.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]!);
    expect(kinds.length).toBeGreaterThan(5);
    expect(Object.keys(ALERT_ADVICE).sort()).toEqual([...new Set(kinds)].sort());
  });
});
