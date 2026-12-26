import { describe, expect, it } from "vitest";
import { deviceOf, goneAt, hadTrouble, peakOf, totalsOf, type Stay } from "./history-rules";

const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 10, min));
const stay = (over: Partial<Stay>): Stay => ({
  placeId: "a",
  role: "participant",
  joinedAt: at(0),
  leftAt: at(10),
  device: "computer",
  lost: 0,
  weakSec: 0,
  ...over,
});

describe("totalsOf", () => {
  it("counts a person once, however often they came back", () => {
    const t = totalsOf(
      [
        stay({ placeId: "h", role: "host", joinedAt: at(3), leftAt: at(20) }),
        stay({ placeId: "a", joinedAt: at(0), leftAt: at(5), lost: 1 }),
        stay({ placeId: "a", joinedAt: at(10), leftAt: at(20), lost: 1, device: "phone" }),
        stay({ placeId: "g", role: "guest", joinedAt: at(5), leftAt: at(6) }),
      ],
      at(30),
    );
    expect(t).toEqual({
      people: 3,
      guests: 1,
      phones: 1,
      peak: 2,
      personSec: (17 + 5 + 10 + 1) * 60,
      hostWait: 180,
      troubled: 1,
      lost: 2,
    });
  });

  it("counts up to now while someone is in it", () => {
    expect(totalsOf([stay({ leftAt: null })], at(7)).personSec).toBe(420);
  });

  it("knows a host who came first from one who never came", () => {
    const host = stay({ placeId: "h", role: "host" });
    expect(totalsOf([host, stay({ joinedAt: at(2) })], at(10)).hostWait).toBe(0);
    expect(totalsOf([host], at(10)).hostWait).toBe(0);
    expect(totalsOf([stay({})], at(10)).hostWait).toBeNull();
  });
});

describe("the rules", () => {
  it("does not count someone leaving as another comes as two", () => {
    expect(peakOf([stay({ leftAt: at(5) }), stay({ joinedAt: at(5) })])).toBe(1);
  });
  it("puts the end between two looks, and close to the last one", () => {
    expect(goneAt(at(0), new Date(at(0).getTime() + 40_000))).toEqual(
      new Date(at(0).getTime() + 20_000),
    );
    expect(goneAt(at(0), at(50))).toEqual(new Date(at(0).getTime() + 30_000));
  });
  it("calls a connection bad after two breaks or a weak minute", () => {
    expect(hadTrouble({ lost: 1, weakSec: 59 })).toBe(false);
    expect(hadTrouble({ lost: 2, weakSec: 0 })).toBe(true);
    expect(hadTrouble({ lost: 0, weakSec: 60 })).toBe(true);
  });
  it("tells phones from tablets and computers", () => {
    expect(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile/15E")).toBe(
      "phone",
    );
    expect(deviceOf("Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/141 Mobile Safari")).toBe(
      "phone",
    );
    expect(deviceOf("Mozilla/5.0 (Linux; Android 15; SM-X710) Chrome/141 Safari")).toBe("tablet");
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0) Chrome/141 Safari")).toBe("computer");
    expect(deviceOf(null)).toBeNull();
  });
});
