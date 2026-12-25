import { describe, expect, it } from "vitest";
import { Playback, clockText, spokenTime, type Sound } from "./playback";

const refuse = (name: string) => () => Promise.reject(Object.assign(new Error("no"), { name }));
type Fake = { -readonly [K in keyof Sound]: Sound[K] } & { paused: boolean };
const sound = (): Fake => {
  const s = {
    currentTime: 0,
    playbackRate: 1,
    paused: true,
    ended: false,
    error: null,
    pause: () => void (s.paused = true),
    play: async () => void (s.paused = false),
  };
  return s;
};

describe("playing a lesson", () => {
  it("counts the time itself when there is no sound", async () => {
    let now = 0;
    const p = new Playback(10_000, () => now);
    await p.play();
    now = 2000;
    expect(p.time()).toBe(2000);
    p.setRate(2);
    now = 3000;
    expect(p.time()).toBe(4000);
    p.pause();
    now = 9000;
    expect(p.time()).toBe(4000);
    await p.play();
    now = 20_000;
    expect(p.step()).toBe(true);
    expect(p.playing).toBe(false);
    // Playing again starts again.
    await p.play();
    expect(p.time()).toBe(0);
  });

  it("follows the first voice and keeps the others with it", async () => {
    const [a, b] = [sound(), sound()];
    const p = new Playback(60_000);
    p.setSounds([a, b]);
    p.seek(5000);
    expect([a.currentTime, b.currentTime]).toEqual([5, 5]);
    await p.play();
    a.currentTime = 8;
    b.currentTime = 7.9;
    p.step();
    expect(b.currentTime).toBe(7.9);
    b.currentTime = 6;
    p.step();
    expect(b.currentTime).toBe(8);
    expect(p.time()).toBe(8000);
    p.pause();
    expect(a.paused && b.paused).toBe(true);
  });

  it("says so when the browser wants a press first", async () => {
    const p = new Playback(1000);
    p.setSounds([{ ...sound(), play: refuse("NotAllowedError") }]);
    expect(await p.play()).toBe("blocked");
    expect(p.playing).toBe(false);
  });

  it("goes on without a voice that cannot be played", async () => {
    let now = 0;
    const p = new Playback(10_000, () => now);
    const good = sound();
    p.setSounds([{ ...sound(), play: refuse("NotSupportedError") }, good]);
    p.seek(4000);
    expect(await p.play()).toBe("silent");
    good.currentTime = 5;
    expect(p.time()).toBe(5000);
    // The other one breaks as well, on the way: the whiteboard counts on by itself.
    good.error = {} as MediaError;
    now = 100;
    expect(p.step()).toBe(false);
    now = 1100;
    expect(p.time()).toBe(6000);
  });

  it("is over when the sound is over", async () => {
    const s = sound();
    const p = new Playback(10_000);
    p.setSounds([s]);
    await p.play();
    Object.assign(s, { currentTime: 9.7, ended: true });
    expect(p.step()).toBe(true);
    expect(p.playing).toBe(false);
  });

  it("writes times for reading and for listening", () => {
    expect(clockText(65_900)).toBe("1:05");
    expect(clockText(3_845_000)).toBe("1:04:05");
    expect(spokenTime(3_661_000)).toBe("1 hour 1 minute 1 second");
    expect(spokenTime(0)).toBe("Start");
  });
});
