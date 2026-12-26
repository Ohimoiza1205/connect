import { describe, expect, it } from "vitest";
import type { LocalVideoTrack } from "livekit-client";
import { otherCamera, sideOf, sideOfLabel, turnAround } from "./camera";

const PHONE = [
  { deviceId: "f", label: "camera2 1, facing front" },
  { deviceId: "b", label: "camera2 0, facing back" },
];

/** A phone whose camera answers as `open` says: the settings it then has, or null for "no". */
function phone(
  open: (how: { facingMode?: { exact: string }; deviceId?: unknown }) => object | null,
  first: object,
) {
  let settings = first;
  const asked: unknown[] = [];
  const track = {
    getSourceTrackSettings: () => settings,
    restartTrack: async (how: { facingMode?: { exact: string }; deviceId?: unknown }) => {
      asked.push(how.deviceId ?? how.facingMode);
      const got = open(how);
      if (!got) throw new Error("NotReadableError");
      settings = got;
    },
  } as unknown as LocalVideoTrack;
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      mediaDevices: {
        enumerateDevices: async () => PHONE.map((d) => ({ ...d, kind: "videoinput" })),
      },
    },
  });
  return { track, asked };
}

describe("turning the camera around", () => {
  it("reads the side from the name of a camera", () => {
    expect(sideOfLabel("camera2 0, facing back")).toBe("environment");
    expect(sideOfLabel("Back Ultra Wide Camera")).toBe("environment");
    expect(sideOfLabel("Front Camera")).toBe("user");
    expect(sideOfLabel("HD Webcam")).toBeNull();
  });

  it("picks the camera on the other side, or simply another one", () => {
    expect(otherCamera(PHONE, "f", "environment")).toBe("b");
    expect(otherCamera([{ deviceId: "x", label: "" }, ...PHONE], "b", "user")).toBe("f");
    const plain = ["x", "y"].map((deviceId) => ({ deviceId, label: "" }));
    expect(otherCamera(plain, "x", "environment")).toBe("y");
    expect(otherCamera(plain, "y", "user")).toBe("x");
    expect(otherCamera(plain.slice(1), "y", "user")).toBeNull();
  });

  it("goes to the back and to the front again", async () => {
    const { track } = phone((how) => ({ facingMode: how.facingMode?.exact, deviceId: "?" }), {
      facingMode: "user",
      deviceId: "f",
    });
    expect(await turnAround(track)).toBe(true);
    expect(sideOf(track)).toBe("environment");
    expect(await turnAround(track)).toBe(true);
    expect(sideOf(track)).toBe("user");
  });

  it("asks by name where asking by side does not work, and remembers the side", async () => {
    const { track } = phone(
      (how) => (how.deviceId ? { deviceId: (how.deviceId as { exact: string }).exact } : null),
      { deviceId: "f" },
    );
    expect(await turnAround(track)).toBe(true);
    expect(sideOf(track)).toBe("environment");
    expect(await turnAround(track)).toBe(true);
    expect(sideOf(track)).toBe("user");
  });

  it("brings the first camera back when there is no other", async () => {
    const { track, asked } = phone(
      (how) => (how.deviceId === "f" ? { deviceId: "f", facingMode: "user" } : null),
      { deviceId: "f", facingMode: "user" },
    );
    expect(await turnAround(track)).toBe(false);
    expect(asked.at(-1)).toBe("f");
    expect(sideOf(track)).toBe("user");
  });
});
