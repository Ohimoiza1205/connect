import { expect, it } from "vitest";
import { firstName } from "./names";

it("uses the first name, or the whole name after a title", () => {
  expect(firstName("Grace Adeyemi")).toBe("Grace");
  expect(firstName(" Grace ")).toBe("Grace");
  expect(firstName("Ms. Adeyemi")).toBe("Ms. Adeyemi");
  expect(firstName("dr Musa Bello")).toBe("dr Musa Bello");
  expect(firstName("Dr")).toBe("Dr");
});
