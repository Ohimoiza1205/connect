import { describe, expect, it } from "vitest";
import { layOut, loudness, packetMs, readPackets, writeWebm, type Packet } from "./webm";

/** 20 ms of speech-sized packets. */
const speech = (from: number, count: number): Packet[] =>
  Array.from({ length: count }, (_, i) => ({
    t: from + i * 20,
    data: Uint8Array.from([0xf8, ...new Array<number>(59).fill((i % 200) + 1)]),
  }));

describe("the sound of a lesson", () => {
  it("knows how long a packet sounds", () => {
    expect(packetMs(Uint8Array.of(0xf8, 1))).toBe(20);
    expect(packetMs(Uint8Array.of(0x18, 1))).toBe(60);
    expect(packetMs(Uint8Array.of(0xf9, 1))).toBe(40);
    expect(packetMs(Uint8Array.of(0xfb, 6))).toBe(120);
    expect(packetMs(Uint8Array.of(0xfb, 63))).toBe(0);
    expect(packetMs(new Uint8Array())).toBe(0);
  });

  it("reads back exactly what it wrote, also when the file is cut off", () => {
    const packets = speech(0, 1000);
    const file = writeWebm(packets, 20_000);
    expect(readPackets(file)).toEqual(packets);
    const cut = readPackets(file.subarray(0, file.length - 30_000));
    expect(cut.length).toBeGreaterThan(400);
    expect(cut).toEqual(packets.slice(0, cut.length));
    expect(readPackets(Uint8Array.of(1, 2, 3))).toEqual([]);
    expect(readPackets(new Uint8Array())).toEqual([]);
  });

  it("reads the files browsers make, whose sizes are not known", () => {
    const b = (s: string) => Uint8Array.from(s.replace(/\s/g, "").match(/../g)!, (h) => parseInt(h, 16)); // prettier-ignore
    const file = b(`
      1A45DFA3 84 42868101
      18538067 01FFFFFFFFFFFFFF
        1549A966 87 2AD7B1 83 0F4240
        1654AE6B 8A AE 88 86 86 415F4F505553
        1F43B675 01FFFFFFFFFFFFFF
          E7 81 00
          A3 86 81 0000 80 F801
          A3 86 81 0014 80 F802
        1F43B675 01FFFFFFFFFFFFFF
          E7 82 03E8
          A0 88 A1 86 81 FFEC 00 F803
          A3 90 81 00`);
    expect(readPackets(file)).toEqual([
      { t: 0, data: Uint8Array.of(0xf8, 1) },
      { t: 20, data: Uint8Array.of(0xf8, 2) },
      { t: 980, data: Uint8Array.of(0xf8, 3) },
    ]);
  });

  it("fills what was not recorded with silence and leaves nothing twice", () => {
    const laid = layOut([...speech(5000, 50), ...speech(1000, 50), ...speech(1500, 50)], 7000);
    let end = 0;
    for (const p of laid) {
      expect(p.t).toBe(end);
      end += packetMs(p.data);
    }
    expect(end).toBeGreaterThanOrEqual(6980);
    expect(end).toBeLessThanOrEqual(7000);
    const loud = laid.filter((p) => p.data.length === 60);
    expect(loud[0]!.t).toBeGreaterThanOrEqual(980);
    expect(loud.filter((p) => p.t < 4000).length).toBeLessThanOrEqual(80);
    expect(loudness(laid, 7000)).toMatch(/^0[1-9]{2}?.*[1-9]0?$/);
    expect(loudness(laid, 7000)[4]).toBe("0");
  });

  it("does not let small differences between clocks add up", () => {
    const slow = speech(0, 3000).map((p, i) => ({ ...p, t: i * 20.05 }));
    const laid = layOut(slow, 60_150);
    const last = laid.findLast((p) => p.data.length === 60)!;
    expect(Math.abs(last.t - slow.at(-1)!.t)).toBeLessThan(70);
  });
});
