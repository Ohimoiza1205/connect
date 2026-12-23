import { describe, expect, it } from "vitest";
import { plainName } from "./plain-name";

describe("emails to a parent", () => {
  it("never lets a typed name become a link or fill the email", () => {
    expect(plainName("Win a prize at evil.com/x")).toBe("Win a prize at evil com x");
    expect(plainName("https://evil.com")).toBe("https evil com");
    expect(plainName("Anne-Marie O'Neil Žofia")).toBe("Anne-Marie O'Neil Žofia");
    expect(plainName("x".repeat(80))).toHaveLength(40);
    expect(plainName("Bank alert 0800 555 0199")).toBe("Bank alert");
    expect(plainName("///")).toBe("A child");
  });
});
