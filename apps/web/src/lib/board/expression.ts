/**
 * Reads "y = x^2 - 3x" and works it out for a number (D-087). A small reader of its own: what
 * people type on a whiteboard is never run as code.
 */
export type Curve = (x: number) => number;

const NAMES: Record<string, (n: number) => number> = {
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  log: Math.log10,
  ln: Math.log,
  exp: Math.exp,
};
/** The same for angles in degrees, as a school calculator has them. */
const turned = (n: number) => (n * Math.PI) / 180;
const IN_DEGREES: typeof NAMES = {
  ...NAMES,
  sin: (n) => Math.sin(turned(n)),
  cos: (n) => Math.cos(turned(n)),
  tan: (n) => (Math.abs(n % 180) === 90 ? NaN : Math.tan(turned(n))),
  asin: (n) => (Math.asin(n) * 180) / Math.PI,
  acos: (n) => (Math.acos(n) * 180) / Math.PI,
  atan: (n) => (Math.atan(n) * 180) / Math.PI,
};
const NUMBERS: Record<string, number> = { pi: Math.PI, e: Math.E };
/** Letters that stand for a number one can change, as in y = ax² + b. */
const MOVING = "abcdkmnpq";
export type Values = Record<string, number>;
const MAX_DEPTH = 100;

/**
 * The curve, or null when it cannot be read. `y =` and `f(x) =` in front are optional. With
 * `values`, other letters are read too, and those that were found go into `found`.
 */
export function curveOf(
  typed: string,
  degrees = false,
  letter = true,
  values: Values | null = null,
  found?: Set<string>,
): Curve | null {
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
      const f = (degrees ? IN_DEGREES : NAMES)[name]!;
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
    if (letter && letters.startsWith("x")) {
      at++;
      return (x) => x;
    }
    const known = Object.keys(NUMBERS).find((n) => letters.startsWith(n));
    if (!known && values && MOVING.includes(letters[0]!)) {
      at++;
      found?.add(letters[0]!);
      const n = values[letters[0]!] ?? 1;
      return () => n;
    }
    if (!known) return fail();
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

/** The letters besides x in these curves, each once. */
export function lettersOf(curves: readonly string[]): string[] {
  const all = new Set<string>();
  for (const c of curves) {
    const found = new Set<string>();
    if (curveOf(c, false, true, {}, found)) for (const l of found) all.add(l);
  }
  return [...all].sort();
}

/**
 * What a sum comes to, or null when it cannot be read or has no answer. Besides what a graph reads:
 * 3e8, 15%, 1,000 and 30°.
 */
export function calculate(typed: string, degrees: boolean): number | null {
  const s = typed
    .replace(/\b\d{1,3}(,\d{3})+(?![\d,])/g, (n) => n.replaceAll(",", ""))
    .replace(/(\d+\.?\d*|\.\d+)e([+-]?\d+)/gi, "($1*10^($2))")
    .replace(/(\d+\.?\d*|\.\d+)\s*%/g, "($1/100)")
    .replace(/(\d+\.?\d*|\.\d+)\s*°/g, degrees ? "$1" : "($1*pi/180)")
    .replace(/=\s*$/, "");
  if (/^\s*[a-z(].*=/i.test(s)) return null;
  const n = curveOf(s, degrees, false)?.(0);
  if (n === undefined || !Number.isFinite(n)) return null;
  // What is left over from counting in twos: sin(180°) is 0, not 0.0000000000000001.
  return Math.abs(n) < 1e-14 && !/e|\^/i.test(typed) ? 0 : n;
}

/** Ten figures at most, and powers of ten for what is very large or very small. */
export function sayNumber(n: number): string {
  const size = Math.abs(n);
  if (n !== 0 && (size >= 1e10 || size < 1e-4)) {
    const [digits, power] = n.toExponential(6).split("e") as [string, string];
    return `${Number(digits)} × 10^${Number(power)}`.replace(/\^(-\d+)/, "^($1)");
  }
  return String(Number(n.toPrecision(10)));
}

/** The sum with its answer, as a formula to write down. Says "about" when figures were left out. */
export function writtenOut(sum: string, n: number): string {
  const answer = sayNumber(n);
  const [digits, power] = answer.replace(/[()]/g, "").split(" × 10^");
  const exact = Math.abs(Number(`${digits}e${power ?? 0}`) - n) <= Math.abs(n) * 1e-13;
  const typed = sum.replace(
    /(\d+\.?\d*|\.\d+)e([+-]?\d+)/gi,
    (_, d: string, p: string) => `${d} times 10^(${Number(p)})`,
  );
  return `${typed} ${exact ? "=" : "~="} ${answer.replace("×", "times")}`;
}
