import { describe, expect, it } from "vitest";
import { isClassCode, newClassCode, parseClassInput } from "./code";

describe("class codes", () => {
  it("makes valid, varied codes", () => {
    const codes = new Set(Array.from({ length: 200 }, newClassCode));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(isClassCode(c)).toBe(true);
  });
  it("never uses look-alike characters", () => {
    for (let i = 0; i < 200; i++) expect(newClassCode()).not.toMatch(/[01ilo]/);
  });
  it("reads codes and links", () => {
    expect(parseClassInput(" K7MQ 2ZP ")).toBe("k7mq2zp");
    expect(parseClassInput("https://connect.example/classes/join/k7mq2zp")).toBe("k7mq2zp");
    expect(parseClassInput("k7mq2z")).toBeNull();
    expect(parseClassInput("k7mq2z0")).toBeNull();
  });
});
