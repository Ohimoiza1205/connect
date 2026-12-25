import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import { describe, expect, it } from "vitest";
import { countVotes, Live, readLive, type Person } from "./live";

const get = (o: Record<string, unknown>) => ({ get: (k: string) => o[k] });
const person = (on: Record<string, number>, vote = "v"): Person => ({
  client: 1,
  name: "A",
  me: false,
  view: null,
  page: null,
  ballot: { vote, on },
  ideas: null,
});

describe("together on a whiteboard", () => {
  it("reads nonsense from others as nothing", () => {
    const s = readLive(
      get({
        timer: { endsAt: "soon" },
        vote: { per: -4, tally: { a: 1e9, b: "x" } },
        ideas: 5,
        lead: [],
      }),
      get({ paper: "javascript:" }),
    );
    expect(s.timer).toBeNull();
    expect(s.vote).toEqual({ id: "", per: 1, tally: { a: 100_000, b: 0 } });
    expect(s.ideas).toBeNull();
    expect(s.lead).toBeNull();
    expect(s.paper).toBe("plain");
  });
  it("gives nobody more votes than agreed, and forgets votes from before", () => {
    const vote = { id: "v", per: 3, tally: null };
    expect(
      countVotes([person({ a: 2, b: 1 }), person({ a: 10 }), person({ c: 3 }, "old")], vote),
    ).toEqual({ a: 5, b: 1 });
  });
  it("tells people about changes", () => {
    const doc = new Y.Doc();
    const live = new Live(doc, new Awareness(doc), 5000);
    let told = 0;
    live.subscribe(() => told++);
    live.set("timer", { id: "t", endsAt: 1 });
    expect(live.state().timer).toEqual({ id: "t", endsAt: 1 });
    live.set("timer", null);
    expect(live.state().timer).toBeNull();
    live.mine("ideas", { round: "r", count: 99, given: [" one ", "", 7] });
    expect(live.people()[0]?.ideas).toEqual({ round: "r", count: 20, given: ["one"] });
    expect(told).toBeGreaterThanOrEqual(3);
    expect(live.now() - Date.now()).toBeGreaterThan(4000);
    live.destroy();
  });
});
