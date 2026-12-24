import { describe, expect, it } from "vitest";
import { byWanted, cleanChoices, isRight, viewPoll, viewTimer, type PollRow } from "./rules";

const poll: PollRow = {
  id: "p",
  question: "Which are prime?",
  options: ["2", "4", "7"],
  multiple: true,
  anonymous: false,
  correct: [0, 2],
  state: "open",
  votes: [
    { voterKey: "a", name: "Ada", choices: [0, 2] },
    { voterKey: "b", name: "Ben", choices: [1] },
  ],
};

describe("polls", () => {
  it("keeps results and right answers from people while it is open", () => {
    const seen = viewPoll(poll, "b", false);
    expect(seen).toMatchObject({
      mine: [1],
      answered: 2,
      counts: null,
      correct: null,
      names: null,
    });
    expect(JSON.stringify(seen)).not.toContain("Ada");
    expect(seen.quiz).toBe(true);
  });
  it("shows hosts everything but who, when it is anonymous", () => {
    expect(viewPoll(poll, null, true)).toMatchObject({
      counts: [1, 1, 1],
      correct: [0, 2],
      names: [["Ada"], ["Ben"], ["Ada"]],
    });
    expect(viewPoll({ ...poll, anonymous: true }, null, true).names).toBeNull();
  });
  it("shows everyone the results once it is over, without names", () => {
    expect(viewPoll({ ...poll, state: "closed" }, "a", false)).toMatchObject({
      counts: [1, 1, 1],
      correct: [0, 2],
      names: null,
    });
  });
  it("takes only answers that fit", () => {
    expect(cleanChoices(poll, [2, 0, 2])).toEqual([0, 2]);
    expect(cleanChoices(poll, [])).toBeNull();
    expect(cleanChoices(poll, [3])).toBeNull();
    expect(cleanChoices(poll, [-1])).toBeNull();
    expect(cleanChoices({ ...poll, multiple: false }, [0, 1])).toBeNull();
  });
  it("needs all right answers and no wrong one", () => {
    expect(isRight([0, 2], [2, 0])).toBe(true);
    expect(isRight([0], [0, 2])).toBe(false);
    expect(isRight([0, 1, 2], [0, 2])).toBe(false);
    expect(isRight([], [])).toBe(false);
  });
});

describe("questions and the countdown", () => {
  it("puts open and wanted questions first", () => {
    const q = [
      { id: "old", votes: 1, answered: false, at: 1 },
      { id: "done", votes: 9, answered: true, at: 2 },
      { id: "top", votes: 4, answered: false, at: 3 },
      { id: "new", votes: 1, answered: false, at: 4 },
    ];
    expect(q.sort(byWanted).map((x) => x.id)).toEqual(["top", "old", "new", "done"]);
  });
  it("forgets a countdown soon after it ended", () => {
    const m = { timerEndsAt: new Date("2026-12-24T10:00:00Z"), timerSeconds: 60 };
    expect(viewTimer(m, new Date("2026-12-24T10:00:05Z"))).not.toBeNull();
    expect(viewTimer(m, new Date("2026-12-24T10:01:00Z"))).toBeNull();
  });
});
