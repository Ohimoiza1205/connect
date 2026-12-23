import { describe, expect, it } from "vitest";
import {
  allRooms,
  allowedSources,
  assignRooms,
  currentBreakout,
  effectiveRole,
  isModerator,
  meetingIsOpen,
  mayChat,
  publicPermissions,
  roomName,
  meetingIdOfRoom,
} from "./rules";

const open = {
  screenShare: "everyone",
  chatAllowed: true,
  unmuteAllowed: true,
  cameraAllowed: true,
};
const strict = {
  screenShare: "host",
  chatAllowed: false,
  unmuteAllowed: false,
  cameraAllowed: false,
};

describe("call rules", () => {
  it("treats hosts and co-hosts as moderators", () => {
    expect(isModerator("host")).toBe(true);
    expect(isModerator("cohost")).toBe(true);
    expect(isModerator("participant")).toBe(false);
    expect(isModerator("guest")).toBe(false);
  });

  it("never limits hosts and co-hosts", () => {
    for (const role of ["host", "cohost"]) {
      expect(allowedSources(strict, { role })).toEqual({
        camera: true,
        microphone: true,
        screen: true,
      });
      expect(mayChat(strict, role)).toBe(true);
    }
  });

  it("follows the meeting settings for everyone else", () => {
    expect(allowedSources(open, { role: "participant" })).toEqual({
      camera: true,
      microphone: true,
      screen: true,
    });
    expect(allowedSources(strict, { role: "guest" })).toEqual({
      camera: false,
      microphone: false,
      screen: false,
    });
    expect(mayChat(strict, "participant")).toBe(false);
  });

  it("lets one person talk when the host allows it", () => {
    expect(allowedSources(strict, { role: "participant", talkAllowed: true }).microphone).toBe(
      true,
    );
  });

  it("describes the permissions for the call screen", () => {
    expect(publicPermissions(strict)).toEqual({
      chat: false,
      unmute: false,
      camera: false,
      share: "host",
    });
  });

  it("names breakout rooms after the meeting", () => {
    expect(roomName("m1", null)).toBe("m1");
    expect(roomName("m1", 2)).toBe("m1-b2");
    expect(allRooms("m1", 2)).toEqual(["m1", "m1-b1", "m1-b2"]);
    expect(allRooms("m1", 0)).toEqual(["m1"]);
  });

  it("sends people to the main room when breakouts are closed or out of range", () => {
    expect(currentBreakout({ breakoutCount: 0 }, { breakout: 2, role: "participant" })).toBe(null);
    expect(currentBreakout({ breakoutCount: 3 }, { breakout: 2, role: "participant" })).toBe(2);
    expect(currentBreakout({ breakoutCount: 3 }, { breakout: 5, role: "participant" })).toBe(null);
    expect(currentBreakout({ breakoutCount: 3 }, { breakout: null, role: "host" })).toBe(null);
  });

  it("spreads people evenly over the rooms", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const rooms = assignRooms(ids, 3, () => 0.42);
    expect(rooms.size).toBe(10);
    const counts = [1, 2, 3].map((n) => [...rooms.values()].filter((r) => r === n).length);
    expect(counts.sort()).toEqual([3, 3, 4]);
  });
});

describe("meetingIdOfRoom", () => {
  it("maps main and breakout rooms back to the meeting", () => {
    expect(meetingIdOfRoom("m1")).toBe("m1");
    expect(meetingIdOfRoom(roomName("m1", 3))).toBe("m1");
    expect(meetingIdOfRoom("m-b1x")).toBe("m-b1x");
  });
});

describe("effectiveRole", () => {
  const teacher = { userId: "t", role: "coteacher" };
  const student = { userId: "s", role: "student" };
  const m = { hostId: "h", classroom: { members: [teacher, student] } };

  it("follows the host and the class, not what was stored on joining", () => {
    expect(effectiveRole(m, { userId: "h", role: "participant" })).toBe("host");
    expect(effectiveRole(m, { userId: "t", role: "participant" })).toBe("cohost");
    expect(effectiveRole(m, { userId: "s", role: "participant" })).toBe("participant");
    // The host handed the meeting over: the old host is not a host any more.
    expect(effectiveRole(m, { userId: "old", role: "host" })).toBe("participant");
  });

  it("keeps a co-host the host picked, but never a guest", () => {
    expect(effectiveRole(m, { userId: "s", role: "cohost" })).toBe("cohost");
    expect(effectiveRole(m, { userId: null, role: "cohost" })).toBe("guest");
    expect(effectiveRole(m, { userId: null, role: "host" })).toBe("guest");
  });
});

describe("meetingIsOpen", () => {
  const active = { status: "active" };
  const paused = { status: "suspended" };
  it("needs the meeting to be on", () => {
    expect(meetingIsOpen({ closedUntil: null, status: "scheduled", host: active })).toBe(true);
    const at = (min: number) => new Date(Date.now() + min * 60_000);
    expect(meetingIsOpen({ closedUntil: at(5), status: "scheduled", host: active })).toBe(false);
    expect(meetingIsOpen({ closedUntil: at(-5), status: "scheduled", host: active })).toBe(true);
    expect(meetingIsOpen({ closedUntil: null, status: "cancelled", host: active })).toBe(false);
  });
  it("closes with its host's account, but a class meeting belongs to the class", () => {
    expect(meetingIsOpen({ closedUntil: null, status: "scheduled", host: paused })).toBe(false);
    const withdrawn = { status: "pending_guardian" };
    expect(meetingIsOpen({ closedUntil: null, status: "scheduled", host: withdrawn })).toBe(false);
    expect(
      meetingIsOpen({
        closedUntil: null,
        status: "scheduled",
        host: paused,
        classroom: { archivedAt: null },
      }),
    ).toBe(true);
  });
  it("closes when the class is archived", () => {
    expect(
      meetingIsOpen({
        closedUntil: null,
        status: "scheduled",
        host: active,
        classroom: { archivedAt: new Date() },
      }),
    ).toBe(false);
  });
});
