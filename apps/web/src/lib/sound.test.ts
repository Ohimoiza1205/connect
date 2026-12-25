import { describe, expect, it, vi } from "vitest";
import { playNotes } from "./sound";

const audio = (state: string) => {
  const node = () => ({
    frequency: { value: 0 },
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn((to: unknown) => to),
    start: vi.fn(),
    stop: vi.fn(),
  });
  return {
    state,
    currentTime: 5,
    destination: {},
    createOscillator: vi.fn(node),
    createGain: node,
  };
};
const note = { hz: 440, at: 1, long: 0.5, loud: 0.1 };

describe("short sounds", () => {
  it("plays each note at its time", () => {
    const a = audio("running");
    playNotes([note, note], a as unknown as AudioContext);
    expect(a.createOscillator).toHaveBeenCalledTimes(2);
    expect(a.createOscillator.mock.results[0]!.value.start).toHaveBeenCalledWith(6);
  });
  it("does not save up sounds while the browser keeps the page silent", () => {
    const a = audio("suspended");
    playNotes([note], a as unknown as AudioContext);
    expect(a.createOscillator).not.toHaveBeenCalled();
  });
});
