import { Room, RoomEvent, Track } from "livekit-client";

/**
 * Recording on the recorder's own device (REC-01, D-035). The call tab is captured with the
 * browser's own screen picker (so the browser shows its sharing bar too), everyone's sound is
 * mixed in, and the file is saved to the recorder's computer. Nothing is uploaded.
 */

export function recordingSupported(
  nav: { userAgent: string; mediaDevices?: { getDisplayMedia?: unknown } } | undefined,
): boolean {
  if (typeof MediaRecorder === "undefined" || !nav?.mediaDevices?.getDisplayMedia) return false;
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
}

/** The best file format this browser can record. */
export function pickMimeType(isSupported: (t: string) => boolean): string {
  const options = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return options.find((t) => isSupported(t)) ?? "";
}

/** "Connect recording 2026-12-21 1004.webm" */
export function recordingFileName(title: string, at: Date, ext: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}${pad(at.getMinutes())}`;
  const safe =
    title
      .replace(/[^\p{L}\p{N} '_-]+/gu, "")
      .trim()
      .slice(0, 60) || "Connect meeting";
  return `${safe} ${stamp}.${ext}`;
}

export type Recorder = { stop: () => Promise<Blob>; mimeType: string };

/** Ask for the call tab, then start recording. Throws if the person cancels the picker. */
export async function captureTab(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 30 },
    audio: false,
    // Chrome offers the current tab first; others show their normal picker.
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions);
}

export function startRecorder(room: Room, display: MediaStream, onEnded: () => void): Recorder {
  const ctx = new AudioContext();
  const mix = ctx.createMediaStreamDestination();
  const added = new Set<string>();
  const addTrack = (track: MediaStreamTrack | undefined) => {
    if (!track || added.has(track.id)) return;
    added.add(track.id);
    ctx.createMediaStreamSource(new MediaStream([track])).connect(mix);
  };
  const addAll = () => {
    addTrack(
      room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack,
    );
    for (const p of room.remoteParticipants.values()) {
      for (const pub of p.audioTrackPublications.values()) addTrack(pub.track?.mediaStreamTrack);
    }
  };
  addAll();
  room.on(RoomEvent.TrackSubscribed, addAll).on(RoomEvent.LocalTrackPublished, addAll);

  const mimeType = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
  const stream = new MediaStream([...display.getVideoTracks(), ...mix.stream.getAudioTracks()]);
  const rec = new MediaRecorder(
    stream,
    mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : {},
  );
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  // The person pressed the browser's own "Stop sharing" button.
  display.getVideoTracks()[0]?.addEventListener("ended", onEnded);
  rec.start(1000);

  return {
    mimeType: rec.mimeType || mimeType || "video/webm",
    stop: () =>
      new Promise<Blob>((resolve) => {
        const finish = () => {
          room.off(RoomEvent.TrackSubscribed, addAll).off(RoomEvent.LocalTrackPublished, addAll);
          display.getTracks().forEach((t) => t.stop());
          void ctx.close();
          resolve(new Blob(chunks, { type: rec.mimeType || "video/webm" }));
        };
        if (rec.state === "inactive") finish();
        else {
          rec.onstop = finish;
          rec.stop();
        }
      }),
  };
}

/** Save a file to the person's computer through the browser's download. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
