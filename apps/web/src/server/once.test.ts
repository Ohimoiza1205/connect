import { describe, expect, it } from "vitest";
import { onceId } from "./once";

const mark = "0b7f3f0e-3c4d-4a55-9d0f-6a2f0c1b2d3e";

describe("onceId", () => {
  it("is the same when the same form is sent again", () => {
    expect(onceId("post", "u1", mark, "Hello")).toBe(onceId("post", "u1", mark, "Hello"));
  });
  it("is another one for other words, another person, another kind and another form", () => {
    const ids = [
      onceId("post", "u1", mark, "Hello"),
      onceId("post", "u1", mark, "Hello!"),
      onceId("post", "u2", mark, "Hello"),
      onceId("comment", "u1", mark, "Hello"),
      onceId("post", "u1", mark.replace("0b", "1b"), "Hello"),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("is new every time for a form without a mark", () => {
    expect(onceId("post", "u1", null, "a")).not.toBe(onceId("post", "u1", null, "a"));
    expect(onceId("post", "u1", "guess", "a")).not.toBe(onceId("post", "u1", "guess", "a"));
  });
  it("looks like every other id", () => {
    expect(onceId("post", "u1", mark, "a")).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  });
});
