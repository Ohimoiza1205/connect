import { describe, expect, it } from "vitest";
import { inboxFor, suggestEmail } from "./mail-help";

describe("suggestEmail", () => {
  it("catches common slips", () => {
    expect(suggestEmail("ada@gmial.com")).toBe("ada@gmail.com");
    expect(suggestEmail("ada@gmail.con")).toBe("ada@gmail.com");
    expect(suggestEmail("Ada.O@hotmial.com")).toBe("Ada.O@hotmail.com");
    expect(suggestEmail("ada@outlok.com")).toBe("ada@outlook.com");
    expect(suggestEmail("ada@iclod.com")).toBe("ada@icloud.com");
  });
  it("leaves real and unknown addresses alone", () => {
    for (const e of [
      "ada@gmail.com",
      "ada@mail.com",
      "ada@example.com",
      "ada@school.edu",
      "ada@ymail.com",
      "ada",
      "@gmail.com",
      "",
    ]) {
      expect(suggestEmail(e), e).toBeNull();
    }
  });
});

describe("inboxFor", () => {
  it("knows well-known services only and never carries the address", () => {
    expect(inboxFor("ada@gmail.com")?.url).toBe("https://mail.google.com/");
    expect(inboxFor("ada@example.com")).toBeNull();
    expect(inboxFor("ada@constructor")).toBeNull();
  });
});
