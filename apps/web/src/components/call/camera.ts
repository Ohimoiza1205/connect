import type { LocalVideoTrack, VideoCaptureOptions } from "livekit-client";

/** The two sides of a phone: towards the person, or away from them. */
export type Side = "user" | "environment";

const RESOLUTION = { width: 1280, height: 720 };
/** Which way a camera was turned here, for browsers that do not say it themselves. */
const turned = new WeakMap<object, Side>();

/** What a camera is called, in the words of Android, iPhone and Windows. */
export function sideOfLabel(label: string): Side | null {
  if (/\b(back|rear|environment|world)\b/i.test(label)) return "environment";
  if (/\b(front|user|face|facetime|selfie)\b/i.test(label)) return "user";
  return null;
}

/**
 * Which way this camera looks. Asked of the camera itself: with a background on, the picture that
 * is sent comes from a drawing, which knows of no side.
 */
export function sideOf(track: LocalVideoTrack): Side {
  const said = track.getSourceTrackSettings().facingMode;
  if (said === "environment" || said === "user") return said;
  return turned.get(track) ?? "user";
}

/** The camera in use now, to come back into the call with the same one. */
export const cameraId = (track: LocalVideoTrack | undefined) =>
  track?.getSourceTrackSettings().deviceId;

/** Another camera than this one: one that is known to look the wanted way, or simply the next. */
export function otherCamera(
  cameras: readonly { deviceId: string; label: string }[],
  now: string | undefined,
  side: Side,
): string | null {
  const others = cameras.filter((c) => c.deviceId && c.deviceId !== now);
  const right = others.find((c) => sideOfLabel(c.label) === side);
  if (right) return right.deviceId;
  const at = cameras.findIndex((c) => c.deviceId === now);
  const next = [...cameras.slice(at + 1), ...cameras.slice(0, Math.max(at, 0))];
  return next.find((c) => c.deviceId)?.deviceId ?? null;
}

/**
 * The other side of the phone. Asked for by side first, then by name. Many phones can only open one
 * camera at a time, and the first try can come too early for them. When nothing works, the camera
 * from before comes back, so that nobody is left with a picture that stands still.
 */
export async function turnAround(track: LocalVideoTrack): Promise<boolean> {
  const from = sideOf(track);
  const before = cameraId(track);
  const to: Side = from === "environment" ? "user" : "environment";
  const start = (how: object) =>
    // "exact" is allowed by browsers, and only missing from LiveKit's own type.
    track.restartTrack({ ...how, resolution: RESOLUTION } as VideoCaptureOptions).then(
      () => true,
      () => false,
    );
  /** Turned off or left meanwhile: the camera must not come on again. */
  const over = () => track.isStopped || track.isMuted;
  /** A browser may answer with the same camera again. That is not turned. */
  const changed = () => {
    const now = track.getSourceTrackSettings();
    return now.facingMode ? now.facingMode === to : now.deviceId !== before;
  };
  if ((await start({ facingMode: { exact: to } })) && changed()) {
    turned.set(track, to);
    return true;
  }
  if (over()) return false;
  const cameras = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(
    (d) => d.kind === "videoinput",
  );
  const other = otherCamera(cameras, before, to);
  if (other) {
    for (let tries = 0; tries < 2; tries++) {
      if ((await start({ deviceId: { exact: other } })) && cameraId(track) !== before) {
        turned.set(track, to);
        return true;
      }
      await new Promise((again) => setTimeout(again, 400));
      if (over()) return false;
    }
  }
  await start(before ? { deviceId: before } : { facingMode: from });
  return false;
}
