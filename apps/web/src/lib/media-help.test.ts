import { describe, expect, it } from "vitest";
import {
  insideAnotherApp,
  problemFrom,
  recordingType,
  unblockSteps,
  whichBrowser,
} from "./media-help";

const iphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const mac =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const android =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const windows =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const firefox = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:153.0) Gecko/20100101 Firefox/153.0";
const err = (name: string, message = "") => new DOMException(message, name);

describe("the camera and sound check", () => {
  it("knows where to send people for the settings", () => {
    expect(whichBrowser(iphone)).toBe("iphone");
    expect(whichBrowser(mac, 5)).toBe("iphone");
    expect(whichBrowser(mac)).toBe("mac-safari");
    expect(whichBrowser(android)).toBe("android");
    expect(whichBrowser(windows)).toBe("computer");
    expect(whichBrowser(firefox)).toBe("firefox");
    expect(unblockSteps("firefox")[1]).toContain("X");
    expect(whichBrowser("Mozilla/5.0 (Android 16; Mobile; rv:153.0) Firefox/153.0")).toBe(
      "android",
    );
    expect(whichBrowser(iphone.replace("Version/26.0", "CriOS/143.0"))).toBe("iphone-app");
    for (const b of [
      "iphone",
      "iphone-app",
      "android",
      "mac-safari",
      "firefox",
      "computer",
    ] as const)
      expect(unblockSteps(b)).toHaveLength(3);
  });
  it("notices a window inside another app", () => {
    expect(insideAnotherApp(`${iphone} [FBAN/FBIOS;FBAV/480.0]`)).toBe(true);
    expect(insideAnotherApp(android.replace("; K)", "; K; wv)"))).toBe(true);
    for (const ua of [iphone, mac, android, windows]) expect(insideAnotherApp(ua)).toBe(false);
  });
  it("tells a no from a question that was closed", () => {
    expect(problemFrom(err("NotAllowedError"), { permission: "denied" })).toBe("blocked");
    expect(problemFrom(err("NotAllowedError"))).toBe("blocked");
    expect(problemFrom(err("NotAllowedError"), { permission: "prompt" })).toBe("unanswered");
    expect(problemFrom(err("NotAllowedError", "Permission dismissed"))).toBe("unanswered");
    expect(problemFrom(err("NotAllowedError", "Permission denied by system"))).toBe("system");
    expect(problemFrom(err("NotAllowedError"), { insideApp: true })).toBe("inside-app");
    expect(problemFrom(err("NotFoundError"))).toBe("none");
    expect(problemFrom(err("NotReadableError"))).toBe("busy");
    expect(problemFrom("?")).toBe("unknown");
  });
  it("picks a recording that the browser can make", () => {
    expect(recordingType(true, (t) => t.startsWith("video/webm"))).toContain("video/webm");
    expect(recordingType(false, (t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(recordingType(true, () => false)).toBeUndefined();
  });
});
