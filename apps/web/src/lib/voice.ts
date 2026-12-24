/** Voice messages (D-083): the limits both sides use. */

/** What stands for one where only words fit, such as the list and a notification. */
export const VOICE_WORDS = "Voice message";
export const MAX_VOICE_SECONDS = 180;

export function clampSeconds(n: number): number {
  return Number.isFinite(n) ? Math.min(MAX_VOICE_SECONDS, Math.max(1, Math.round(n))) : 1;
}

/** 75 becomes 1:15. */
export const voiceClock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
