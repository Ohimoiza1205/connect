/** The parts of an <audio> element this needs. */
export type Sound = Pick<
  HTMLMediaElement,
  "currentTime" | "playbackRate" | "paused" | "pause" | "play" | "readyState" | "muted"
>;

/** Voices may run this far apart before the others are put back in step. */
const APART_MS = 200;

/**
 * One clock for a lesson (D-096). With sound, the first voice is the clock: when it waits for the
 * network, the whiteboard waits too. Without sound, the time is counted here.
 */
export class Playback {
  playing = false;
  rate = 1;
  private readonly sounds: Sound[] = [];
  private from = 0;
  private since = 0;

  constructor(
    readonly durationMs: number,
    private readonly now: () => number = () => performance.now(),
  ) {}

  setSounds(sounds: Sound[]) {
    const t = this.time();
    this.sounds.splice(0, this.sounds.length, ...sounds);
    this.seek(t);
  }

  time(): number {
    const lead = this.sounds[0];
    const t = lead
      ? lead.currentTime * 1000
      : this.from + (this.playing ? (this.now() - this.since) * this.rate : 0);
    return Math.max(0, Math.min(this.durationMs, t));
  }

  seek(ms: number) {
    const t = Math.max(0, Math.min(this.durationMs, ms));
    this.from = t;
    this.since = this.now();
    for (const s of this.sounds) s.currentTime = t / 1000;
  }

  /** False when the browser did not allow sound: it wants a press first. */
  async play(): Promise<boolean> {
    if (this.time() >= this.durationMs - 50) this.seek(0);
    this.from = this.time();
    this.since = this.now();
    this.playing = true;
    try {
      await Promise.all(this.sounds.map((s) => s.play()));
      return true;
    } catch (error) {
      // Stopped again before it had begun.
      if (error instanceof DOMException && error.name === "AbortError") return true;
      this.pause();
      return false;
    }
  }

  pause() {
    this.from = this.time();
    this.playing = false;
    for (const s of this.sounds) s.pause();
  }

  setRate(rate: number) {
    this.from = this.time();
    this.since = this.now();
    this.rate = rate;
    for (const s of this.sounds) s.playbackRate = rate;
  }

  /** Called for every picture: keeps the voices together and stops at the end. True: it is over. */
  step(): boolean {
    if (!this.playing) return false;
    const t = this.time();
    for (const s of this.sounds.slice(1))
      if (Math.abs(s.currentTime * 1000 - t) > APART_MS) s.currentTime = t / 1000;
    if (t < this.durationMs - 30) return false;
    this.pause();
    return true;
  }
}

/** "4:05", or "1:04:05". */
export function clockText(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** The same for a screen reader: "4 minutes 5 seconds". */
export function spokenTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const part = (n: number, word: string) => (n > 0 ? [`${n} ${word}${n === 1 ? "" : "s"}`] : []);
  const all = [
    ...part(Math.floor(s / 3600), "hour"),
    ...part(Math.floor(s / 60) % 60, "minute"),
    ...part(s % 60, "second"),
  ];
  return all.join(" ") || "Start";
}
