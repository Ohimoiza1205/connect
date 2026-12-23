import { describe, expect, it } from "vitest";
import { encodePass } from "./pass-drawing";
import { cleanName, decodePractice, encodePractice } from "./practice-link";

const strokes = [
  {
    points: [
      { x: 100, y: 100 },
      { x: 200, y: 140 },
    ],
  },
];
const made = (to: string, from: string) => encodePractice({ to, from, strokes });
/** A link as somebody else could write it by hand. */
const forged = (names: string, scene: "blank" | "family" = "blank") => {
  const bytes = new TextEncoder().encode(names);
  const text = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  const none = [null, null, null, null];
  return `${text.replace(/=+$/, "")}.${encodePass({ scene, slices: none, strokes })}`;
};

describe("a practice call in a link", () => {
  it("arrives with both names and the drawing", () => {
    for (const [to, from] of [
      ["Dad", "Ama"],
      ["Grand-m\u00e8re", "Zo\u00eb O\u2019Neill"],
      ["\u7238\u7238", "\u963f\u5c14\u00b7\u738b"],
      ["Mum & Dad", "Dr. Kim"],
      ["Grandma and Grandpa Joe", "J.R."],
      ["\u0628\u0627\u0628\u0627", "\u0639\u0644\u06cc\u200c\u0631\u0636\u0627"],
    ] as const) {
      const got = decodePractice(made(to, from)!)!;
      expect([got.to, got.from]).toEqual([to, from]);
      expect(got.strokes).toHaveLength(1);
    }
    expect(decodePractice(forged("Dad\nAma"))).not.toBeNull();
  });

  it("needs both names", () => {
    expect(made("", "Ama")).toBeNull();
    expect(made("Dad", " 42 ")).toBeNull();
  });

  it("keeps only what a name can have", () => {
    expect(cleanName("  Dad <b>1</b> www.x.com")).toBe("Dad bb wwwxcom");
    expect(cleanName("a".repeat(50))).toHaveLength(30);
    expect(cleanName(`e${"\u0323".repeat(9)}`).length).toBeLessThan(5);
  });

  it("refuses links that this page would never write", () => {
    for (const names of [
      "Dad",
      "Dad\n",
      "Dad\nAma\nBank",
      "Dad\nwww.bank.com",
      "Dad\nCall 555 0100",
      `Dad\n${"a".repeat(31)}`,
      "Dad\n Ama",
      "Dad\n<b>",
      "Dad\n\u3164",
      "Dad\nAnn\u034f",
      "Dad\n\u0301",
      "Dad\nAn\u200cna",
      "Dad\nConnect support",
      "Dad\nC onnect",
      "Dad\nThe Connect Team",
      "Dad\n\uff23\uff2f\uff2e\uff2e\uff25\uff23\uff34",
      "Dad\nMicrosoft Support",
      "Your account is locked\nAma",
      "Dad\n\u0410nna",
      "Dad\n\u202eAma",
    ])
      expect(decodePractice(forged(names)), names).toBeNull();
    expect(decodePractice(forged("Dad\nAma", "family"))).toBeNull();
    expect(decodePractice(made("Dad", "Ama")!.slice(0, -2))).toBeNull();
    for (const text of ["", ".", "a.b", "x".repeat(5000)]) expect(decodePractice(text)).toBeNull();
  });
});
