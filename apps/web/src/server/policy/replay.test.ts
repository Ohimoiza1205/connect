import { describe, expect, it } from "vitest";
import { replayRights, type ReplayFacts } from "./replay";

const facts = (f: Partial<ReplayFacts>): ReplayFacts => ({
  isAuthor: false,
  authorActive: true,
  shared: true,
  ready: true,
  closed: false,
  classRole: undefined,
  isHost: false,
  wasThere: false,
  blocked: false,
  ...f,
});
const all = { view: true, manage: true, remove: true };
const none = { view: false, manage: false, remove: false };
const view = { view: true, manage: false, remove: false };

describe("who may open a lesson", () => {
  it("lets the person who kept it do everything", () => {
    expect(replayRights(facts({ isAuthor: true, shared: false, ready: false }))).toEqual(all);
    // While our staff keep the meeting closed, they can still delete it.
    expect(replayRights(facts({ isAuthor: true, closed: true }))).toEqual({ ...all, view: false });
  });

  it("lets every teacher of the class look at it, share it and delete it", () => {
    for (const classRole of ["owner", "coteacher"] as const)
      expect(replayRights(facts({ classRole, shared: false }))).toEqual(all);
  });

  it("lets students of the class look at it once it is shared, and nothing else", () => {
    expect(replayRights(facts({ classRole: "student" }))).toEqual(view);
    for (const f of [
      { shared: false },
      { ready: false },
      { closed: true },
      { authorActive: false },
    ])
      expect(replayRights(facts({ classRole: "student", ...f }))).toEqual(none);
  });

  it("does not open for someone who was there but is not in the class any more", () => {
    expect(replayRights(facts({ classRole: null, wasThere: true, isHost: true }))).toEqual(none);
  });

  it("opens for whoever was in a meeting without a class while it was kept", () => {
    expect(replayRights(facts({}))).toEqual(none);
    expect(replayRights(facts({ wasThere: true }))).toEqual(view);
    expect(replayRights(facts({ wasThere: true, blocked: true }))).toEqual(none);
    expect(replayRights(facts({ isHost: true }))).toEqual(all);
  });
});
