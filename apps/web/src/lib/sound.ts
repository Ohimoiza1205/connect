/**
 * One place for the short sounds made in the browser. Browsers keep a page silent until the first
 * press on it, and Safari lets it make a sound later only if the sound was started by a press. So
 * the first press on any page gets the sound ready, and a call that comes in an hour later rings.
 */
let ctx: AudioContext | null = null;

export function soundContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
  } catch {
    return null;
  }
  // Also after a phone call or another app took the sound away.
  if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  return ctx;
}

if (typeof document !== "undefined") {
  const ready = () => {
    if (soundContext()?.state === "running") {
      document.removeEventListener("pointerup", ready, true);
      document.removeEventListener("keydown", ready, true);
    }
  };
  document.addEventListener("pointerup", ready, true);
  document.addEventListener("keydown", ready, true);
}

/** Notes one after another. Nothing is kept for later: a sound that comes late says the wrong thing. */
export function playNotes(
  notes: { hz: number; at: number; long: number; loud: number; held?: boolean }[],
  audio = soundContext(),
) {
  if (audio?.state !== "running") return;
  for (const n of notes) {
    const from = audio.currentTime + n.at;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = n.hz;
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.exponentialRampToValueAtTime(n.loud, from + 0.04);
    if (n.held) gain.gain.setValueAtTime(n.loud, from + n.long - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + n.long);
    tone.connect(gain).connect(audio.destination);
    tone.start(from);
    tone.stop(from + n.long + 0.05);
  }
}

/** Two soft notes: the time is up. */
export const chime = () =>
  playNotes([
    { hz: 660, at: 0, long: 0.6, loud: 0.18 },
    { hz: 880, at: 0.22, long: 0.6, loud: 0.18 },
  ]);

/** Someone is at the door of the meeting. */
export const knock = () =>
  playNotes([
    { hz: 520, at: 0, long: 0.25, loud: 0.12 },
    { hz: 520, at: 0.2, long: 0.35, loud: 0.12 },
  ]);
