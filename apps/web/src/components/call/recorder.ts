import { pickMimeType, recordingFileName, saveFile } from "@/lib/recording-file";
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

export { pickMimeType, recordingFileName, saveFile };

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
  // Another microphone, or this one started again (noise removal, plugged in anew), is a new sound
  // that no event of the room tells about. Without this the recorder's own voice goes missing.
  const again = setInterval(addAll, 500);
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
          clearInterval(again);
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
