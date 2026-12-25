import { describe, expect, it } from "vitest";
import { calculate, sayNumber, writtenOut } from "./expression";

const said = (s: string, degrees = true) => {
  const n = calculate(s, degrees);
  return n === null ? null : sayNumber(n);
};

describe("the calculator", () => {
  it("works out what is typed in a lesson", () => {
    expect(said("2 + 3 * 4")).toBe("14");
    expect(said("0.1 + 0.2")).toBe("0.3");
    expect(said("1/3")).toBe("0.3333333333");
    expect(said("1/2 * 9.81 * 3^2")).toBe("44.145");
    expect(said("sqrt(3^2 + 4^2) =")).toBe("5");
    expect(said("√(16)")).toBe("4");
    expect(said("1,000 + 1")).toBe("1001");
    expect(said("1,234,567 * 2")).toBe("2469134");
    expect(said("15% * 80")).toBe("12");
  });
  it("counts angles in degrees, or not", () => {
    expect(said("sin(30)")).toBe("0.5");
    expect(said("sin 30°")).toBe("0.5");
    expect(said("sin(180)")).toBe("0");
    expect(said("cos 90")).toBe("0");
    expect(said("tan 45")).toBe("1");
    expect(said("tan 90")).toBeNull();
    expect(said("atan(1)")).toBe("45");
    expect(said("sin(pi/2)", false)).toBe("1");
    expect(said("sin 30°", false)).toBe("0.5");
  });
  it("knows powers of ten", () => {
    expect(said("3e8 * 2")).toBe("600000000");
    expect(said("3e8^2")).toBe("9 × 10^16");
    expect(said("1.6e-19 * 2")).toBe("3.2 × 10^(-19)");
    expect(said("6.67*10^-11")).toBe("6.67 × 10^(-11)");
  });
  it("writes the sum down with its answer", () => {
    const out = (s: string) => writtenOut(s, calculate(s, true)!);
    expect(out("0.1 + 0.2")).toBe("0.1 + 0.2 = 0.3");
    expect(out("1/3")).toBe("1/3 ~= 0.3333333333");
    expect(out("1.6e-19 * 2")).toBe("1.6 times 10^(-19) * 2 = 3.2 times 10^(-19)");
  });
  it("says nothing when there is no answer", () => {
    for (const s of ["", "2 +", "1/0", "x + 1", "y = 2", "sqrt(-1)", "alert(1)"])
      expect(said(s), s).toBeNull();
  });
});
