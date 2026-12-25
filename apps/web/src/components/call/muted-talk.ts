import type { LocalAudioTrack } from "livekit-client";

/** How loud a moment is, from 0 to 1. */
export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return samples.length === 0 ? 0 : Math.sqrt(sum / samples.length);
}

/** Loud enough to be somebody at this microphone, not the room. */
const VOICE = 0.03;
/** Looks at once, five a second. A cough or a door is shorter. */
const LOOKS = 8;
const NEEDED = 6;

/** Whether the last looks sound like someone talking on and on. */
export function isTalking(looks: readonly number[]): boolean {
  return looks.length >= LOOKS && looks.slice(-LOOKS).filter((l) => l > VOICE).length >= NEEDED;
}

/**
 * Notices that somebody talks while their microphone is off, as every other call app does. It
 * only measures how loud it is, here in the page: nothing is kept and nothing is sent.
 */
export function watchMutedTalk(track: LocalAudioTrack, onTalk: () => void): () => void {
  const source = track.mediaStreamTrack;
  if (source.readyState !== "live" || typeof AudioContext === "undefined") return () => undefined;
  // The original is silent while muted. The copy is not, and goes nowhere but into the meter.
  const copy = source.clone();
  copy.enabled = true;
  const ctx = new AudioContext();
  const meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  ctx.createMediaStreamSource(new MediaStream([copy])).connect(meter);
  const samples = new Float32Array(meter.fftSize);
  let looks: number[] = [];
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(samples);
    looks = [...looks.slice(1 - LOOKS), loudness(samples)];
    if (!isTalking(looks)) return;
    looks = [];
    onTalk();
  }, 200);
  return () => {
    clearInterval(timer);
    copy.stop();
    void ctx.close().catch(() => undefined);
  };
}
