import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  accountsEnv: () => ({ BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret" }),
}));

const { newDeviceMark, readDeviceMark } = await import("./known-device");

describe("the mark of a browser used before", () => {
  it("works for the person it was made for", () => {
    const mark = newDeviceMark("a@example.com");
    expect(readDeviceMark(mark, "a@example.com")).toBe(mark.split(".")[0]);
  });

  it("is worth nothing for anyone else", () => {
    expect(readDeviceMark(newDeviceMark("a@example.com"), "b@example.com")).toBeNull();
  });

  it("cannot be made up or changed", () => {
    const [id, mac] = newDeviceMark("a@example.com").split(".") as [string, string];
    const other = `${id[0] === "A" ? "B" : "A"}${id.slice(1)}`;
    for (const bad of [undefined, "", "x", `${id}.`, `${other}.${mac}`, `${id}.${mac}x`]) {
      expect(readDeviceMark(bad, "a@example.com")).toBeNull();
    }
  });
});
