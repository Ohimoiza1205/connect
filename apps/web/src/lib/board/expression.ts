/**
 * Reads "y = x^2 - 3x" and works it out for a number (D-087). A small reader of its own: what
 * people type on a whiteboard is never run as code.
 */
export type Curve = (x: number) => number;

const NAMES: Record<string, (n: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  log: Math.log10,
  ln: Math.log,
  exp: Math.exp,
};
const NUMBERS: Record<string, number> = { pi: Math.PI, e: Math.E };
const MAX_DEPTH = 100;

/** The curve, or null when it cannot be read. `y =` and `f(x) =` in front are optional. */
export function curveOf(typed: string): Curve | null {
  const s = typed
    .trim()
    .replace(/^(y|[a-z]\s*\(\s*x\s*\))\s*=/i, "")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/[·×]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/(\d),(\d)/g, "$1.$2")
    .toLowerCase();
  if (!s.trim() || s.length > 200) return null;
  let at = 0;
  let depth = 0;
  const skip = () => {
    while (/\s/.test(s[at] ?? "")) at++;
  };
  const eat = (c: string) => {
    skip();
    if (s[at] !== c) return false;
    at++;
    return true;
  };
  const fail = (): never => {
    throw new Error("not a formula");
  };
  const deeper = <T>(f: () => T): T => {
    if (++depth > MAX_DEPTH) fail();
    const r = f();
    depth--;
    return r;
  };

  function sum(): Curve {
    let a = product();
    for (;;) {
      if (eat("+")) {
        const [l, r] = [a, product()];
        a = (x) => l(x) + r(x);
      } else if (eat("-")) {
        const [l, r] = [a, product()];
        a = (x) => l(x) - r(x);
      } else return a;
    }
  }
  function product(): Curve {
    let a = signed();
    for (;;) {
      skip();
      if (eat("*")) {
        const [l, r] = [a, signed()];
        a = (x) => l(x) * r(x);
      } else if (eat("/")) {
        const [l, r] = [a, signed()];
        a = (x) => l(x) / r(x);
      } else if (/[a-z0-9(|.]/.test(s[at] ?? "") && !(s[at] === "|" && bars > 0)) {
        // 3x, 2(x+1), x sin(x)
        const [l, r] = [a, power()];
        a = (x) => l(x) * r(x);
      } else return a;
    }
  }
  function signed(): Curve {
    return deeper(() => {
      if (eat("-")) {
        const a = signed();
        return (x) => -a(x);
      }
      if (eat("+")) return signed();
      return power();
    });
  }
  function power(): Curve {
    const a = atom();
    if (!eat("^")) return a;
    const b = signed();
    return (x) => a(x) ** b(x);
  }
  let bars = 0;
  function atom(): Curve {
    skip();
    const number = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(at));
    if (number) {
      at += number[0].length;
      const n = Number(number[0]);
      return () => n;
    }
    if (eat("(")) {
      const a = deeper(sum);
      return eat(")") ? a : fail();
    }
    if (eat("|")) {
      bars++;
      const a = deeper(sum);
      bars--;
      return eat("|") ? (x) => Math.abs(a(x)) : fail();
    }
    const letters = /^[a-z]+/.exec(s.slice(at))?.[0] ?? fail();
    const name = Object.keys(NAMES).find((n) => letters.startsWith(n));
    if (name) {
      at += name.length;
      const f = NAMES[name]!;
      // sin x and sin(x), and also sin^2(x).
      const to = eat("^") ? atom() : null;
      skip();
      // sin(x)^2 is the square of sin(x), and sin 2x takes all of 2x.
      let a = s[at] === "(" ? atom() : deeper(power);
      while (s[at - 1] !== ")" && /[a-z0-9]/.test(s[at] ?? "")) {
        const [l, r] = [a, deeper(power)];
        a = (x) => l(x) * r(x);
      }
      return to ? (x) => f(a(x)) ** to(x) : (x) => f(a(x));
    }
    if (letters.startsWith("x")) {
      at++;
      return (x) => x;
    }
    const known = Object.keys(NUMBERS).find((n) => letters.startsWith(n)) ?? fail();
    at += known.length;
    return () => NUMBERS[known]!;
  }

  try {
    const curve = sum();
    skip();
    return at === s.length ? curve : null;
  } catch {
    return null;
  }
}
