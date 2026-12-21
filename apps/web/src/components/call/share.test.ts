import { describe, expect, it } from "vitest";
import {
  currentPresenter,
  permissionAllows,
  permissionAllowsShare,
  screenShareSupported,
} from "./share";

describe("screen sharing helpers", () => {
  it("reads the media permissions", () => {
    expect(permissionAllowsShare(undefined)).toBe(true);
    expect(permissionAllowsShare({ canPublish: true, canPublishSources: [] })).toBe(true);
    expect(permissionAllowsShare({ canPublish: true, canPublishSources: [1, 2, 3, 4] })).toBe(true);
    expect(permissionAllowsShare({ canPublish: true, canPublishSources: [1, 2] })).toBe(false);
    expect(permissionAllowsShare({ canPublish: false, canPublishSources: [] })).toBe(false);
  });

  it("offers sharing only on computers with a screen picker", () => {
    const md = { getDisplayMedia: () => null };
    const desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36";
    const phone = "Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/140.0 Mobile Safari/537.36";
    expect(screenShareSupported({ userAgent: desktop, mediaDevices: md })).toBe(true);
    expect(screenShareSupported({ userAgent: phone, mediaDevices: md })).toBe(false);
    expect(screenShareSupported({ userAgent: desktop, mediaDevices: {} })).toBe(false);
    expect(screenShareSupported(undefined)).toBe(false);
  });

  it("puts the newest share on the stage", () => {
    const at = new Map([
      ["a", 10],
      ["b", 20],
    ]);
    expect(currentPresenter(["a", "b"], at)).toBe("b");
    expect(currentPresenter(["a"], at)).toBe("a");
    expect(currentPresenter(["c"], at)).toBe("c");
    expect(currentPresenter([], at)).toBeNull();
  });
});

describe("permissionAllows", () => {
  it("checks the camera and microphone the same way as the screen", () => {
    const p = { canPublish: true, canPublishSources: [1] };
    expect(permissionAllows(p, "camera")).toBe(true);
    expect(permissionAllows(p, "microphone")).toBe(false);
    expect(permissionAllows({ canPublish: true, canPublishSources: [] }, "microphone")).toBe(true);
  });
});
