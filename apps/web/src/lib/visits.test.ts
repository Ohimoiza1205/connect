import { describe, expect, it } from "vitest";
import { asksNotToBeCounted, countedUrl, publicPages } from "./visits";

const at = (path: string) => countedUrl(`https://nice.example${path}`);

describe("what is counted (D-103)", () => {
  it("counts the public pages and the sign-in screens", () => {
    expect(publicPages).toContain("/products/whiteboard");
    for (const p of [...publicPages, "/sign-in", "/sign-up"]) {
      expect(at(p)).toBe(`https://nice.example${p}`);
    }
  });
  it("drops everything after the page", () => {
    expect(at("/sign-in?next=/m/abc-defg-hij&email=a@example.com")).toBe(
      "https://nice.example/sign-in",
    );
    expect(at("/draw#secret-drawing")).toBe("https://nice.example/draw");
  });
  it.each([
    "/home",
    "/m/abc-defg-hij",
    "/boards/123",
    "/messages",
    "/admin",
    "/parent",
    "/book/anna",
    "/invitation/abc",
    "/about/../m/abc",
    "/verify",
    "/nothing-here",
    "//evil.example/about/x",
  ])("never counts %s", (path) => {
    expect(at(path)).toBeNull();
  });
  it("sends nothing for an address it cannot read", () => {
    expect(countedUrl("about")).toBeNull();
  });
  it("listens to browsers that ask not to be measured", () => {
    expect(asksNotToBeCounted({ globalPrivacyControl: true })).toBe(true);
    expect(asksNotToBeCounted({ doNotTrack: "1" })).toBe(true);
    expect(asksNotToBeCounted({ doNotTrack: null })).toBe(false);
    expect(asksNotToBeCounted({})).toBe(false);
  });
});
