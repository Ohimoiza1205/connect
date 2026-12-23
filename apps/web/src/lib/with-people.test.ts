import { expect, it } from "vitest";
import { withPeople } from "./with-people";

it("says who in a few words", () => {
  expect(withPeople([])).toBe("");
  expect(withPeople(["Maya Chen"])).toBe("Maya Chen");
  expect(withPeople(["Maya Chen", "Leo Park"])).toBe("Maya and Leo");
  expect(withPeople(["Maya Chen", "sam@x.com", "Leo Park"])).toBe("Maya, sam@x.com and Leo");
  expect(withPeople(["Maya", "Leo", "Sam", "Ada"], 9)).toBe("Maya, Leo and 7 others");
  expect(withPeople(["Maya"], 2)).toBe("Maya and 1 other");
});
