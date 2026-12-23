import { describe, expect, it } from "vitest";
import { dueIn, todoFrom } from "./todo-line";

const now = { date: "2026-12-23", time: "10:00" }; // a Wednesday
const people = [
  { id: "me", name: "Grace Hopper" },
  { id: "s", name: "Samuel Okafor" },
  { id: "m1", name: "Maya Lin" },
  { id: "m2", name: "Maya Torres" },
];
const read = (line: string) => todoFrom(line, people, "me", now);

describe("todoFrom", () => {
  it("hears who, what and by when", () => {
    expect(read("Samuel will bring the slides by Friday")).toEqual({
      ownerId: "s",
      text: "Bring the slides",
      dueOn: "2026-12-25",
    });
    expect(read("I'll book the room tomorrow")).toEqual({
      ownerId: "me",
      text: "Book the room",
      dueOn: "2026-12-24",
    });
  });
  it("hears a name and a colon", () => {
    expect(read("Samuel: send the contract tomorrow")).toEqual({
      ownerId: "s",
      text: "Send the contract",
      dueOn: "2026-12-24",
    });
    expect(read("Note: the room is cold")).toBeNull();
  });
  it("needs the full name when two people share a first name", () => {
    expect(read("Maya to call the school")).toBeNull();
    expect(read("Maya Torres to call the school")?.ownerId).toBe("m2");
  });
  it("leaves ordinary notes alone", () => {
    expect(read("The pendulum is slower at the top")).toBeNull();
    expect(read("Samuel asked about friction")).toBeNull();
    expect(read("It will rain on Friday")).toBeNull();
  });
});

describe("dueIn", () => {
  it("does not mistake other words for a day", () => {
    expect(dueIn("Draw it on the board", now)).toEqual({
      text: "Draw it on the board",
      dueOn: null,
    });
    expect(dueIn("Write it by hand", now)).toEqual({ text: "Write it by hand", dueOn: null });
  });
  it("reads a date", () => {
    expect(dueIn("Send the form by 5 January", now).dueOn).toBe("2027-01-05");
  });
});
