import { describe, expect, it } from "vitest";
import { pickMimeType, recordingFileName, recordingSupported } from "./recorder";

describe("recorder helpers", () => {
  it("prefers VP9 WebM and falls back", () => {
    expect(pickMimeType(() => true)).toBe("video/webm;codecs=vp9,opus");
    expect(pickMimeType((t) => t === "video/mp4")).toBe("video/mp4");
    expect(pickMimeType(() => false)).toBe("");
  });

  it("names files after the meeting and time, without unsafe characters", () => {
    const at = new Date(2026, 11, 21, 10, 4);
    expect(recordingFileName("Team: plan/review?", at, "webm")).toBe(
      "Team planreview 2026-12-21 1004.webm",
    );
    expect(recordingFileName("///", at, "txt")).toBe("Connect meeting 2026-12-21 1004.txt");
  });

  it("is not offered without MediaRecorder or on phones", () => {
    expect(recordingSupported(undefined)).toBe(false);
  });
});
