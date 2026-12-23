import { describe, expect, it } from "vitest";
import { problemText } from "./device-problem";

describe("problemText", () => {
  it("says nothing when both devices work, and names the one that does not", () => {
    expect(problemText({})).toBeNull();
    expect(problemText({ mic: "No microphone was found." })).toBe("No microphone was found.");
  });

  it("says one thing when both fail for the same reason", () => {
    expect(
      problemText({
        cam: "No camera was found. You can still join without it.",
        mic: "No microphone was found. You can still join without it.",
      }),
    ).toBe("No camera or microphone was found. You can still join without them.");
    const blocked = (what: string) =>
      `Your browser is blocking the ${what}. Click the small icon beside the web address to allow it, or join without it.`;
    expect(problemText({ cam: blocked("camera"), mic: blocked("microphone") })).toBe(
      "Your browser is blocking the camera and microphone. Click the small icon beside the web address to allow them, or join without them.",
    );
    expect(problemText({ cam: "Not here.", mic: "Not here." })).toBe("Not here.");
  });

  it("says both when the reasons differ", () => {
    expect(problemText({ cam: "Camera busy.", mic: "No microphone." })).toBe(
      "Camera busy. No microphone.",
    );
  });
});
