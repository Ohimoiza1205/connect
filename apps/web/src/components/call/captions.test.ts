import { describe, expect, it } from "vitest";
import { captionSupport, mergeCaption, transcriptText } from "./captions";

describe("captions", () => {
  it("replaces a growing phrase and keeps at most three lines", () => {
    let lines = mergeCaption([], { id: "a", who: "Ada", text: "Hel", final: false, at: 0 }, 0);
    lines = mergeCaption(lines, { id: "a", who: "Ada", text: "Hello", final: true, at: 1 }, 1);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.text).toBe("Hello");
    for (const id of ["b", "c", "d"]) {
      lines = mergeCaption(lines, { id, who: "Bo", text: id, final: true, at: 2 }, 2);
    }
    expect(lines.map((l) => l.id)).toEqual(["b", "c", "d"]);
  });

  it("drops old lines", () => {
    const lines = mergeCaption(
      [{ id: "a", who: "Ada", text: "old", final: true, at: 0 }],
      { id: "b", who: "Bo", text: "new", final: true, at: 9000 },
      9000,
    );
    expect(lines.map((l) => l.id)).toEqual(["b"]);
  });

  it("writes a plain transcript with times", () => {
    const text = transcriptText(
      "Team call",
      [{ who: "Ada", text: "Hello", at: Date.parse("2026-12-21T10:04:05Z") }],
      "UTC",
    );
    expect(text).toContain("[10:04:05] Ada: Hello");
    expect(text).toContain("may contain mistakes");
  });

  it("reports no support outside a browser", async () => {
    expect(await captionSupport("en-US")).toBe("unavailable");
  });
});
