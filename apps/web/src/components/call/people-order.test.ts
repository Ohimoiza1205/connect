import { describe, expect, it } from "vitest";
import { peopleInOrder } from "./people-order";

const p = (name: string, role = "participant", me = false) => ({ name, role, me });
const names = (find = "") =>
  peopleInOrder(
    [
      p("Zoe", "participant", true),
      p("ben 10"),
      p("Ben 9"),
      p("Yara", "cohost"),
      p("Émile Świętopełk"),
      p("Tara", "host"),
    ],
    find,
  ).map((x) => x.name);

describe("the list of people in a call", () => {
  it("has you first, then the hosts, then everyone by name", () => {
    expect(names()).toEqual(["Zoe", "Tara", "Yara", "Ben 9", "ben 10", "Émile Świętopełk"]);
  });
  it("finds a person by any part of the name, without the accents", () => {
    expect(names("swietopelk emile")).toEqual(["Émile Świętopełk"]);
    expect(names("BEN")).toEqual(["Ben 9", "ben 10"]);
    expect(names("nobody")).toEqual([]);
  });
});
