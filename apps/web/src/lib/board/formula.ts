/**
 * Formulas typed the way people type them, "1/2 + sqrt(x^2 + 1)", turned into TeX (D-087). Whoever
 * knows TeX writes that instead: anything with a backslash is taken as it is.
 */

const WORDS: Record<string, string> = {
  alpha: "\\alpha",
  beta: "\\beta",
  gamma: "\\gamma",
  delta: "\\delta",
  Delta: "\\Delta",
  epsilon: "\\varepsilon",
  theta: "\\theta",
  lambda: "\\lambda",
  mu: "\\mu",
  pi: "\\pi",
  rho: "\\rho",
  sigma: "\\sigma",
  Sigma: "\\Sigma",
  tau: "\\tau",
  phi: "\\varphi",
  omega: "\\omega",
  Omega: "\\Omega",
  sum: "\\sum",
  prod: "\\prod",
  int: "\\int",
  lim: "\\lim",
  infinity: "\\infty",
  inf: "\\infty",
  sin: "\\sin",
  cos: "\\cos",
  tan: "\\tan",
  log: "\\log",
  ln: "\\ln",
  min: "\\min",
  max: "\\max",
  deg: "{}^\\circ",
  angle: "\\angle",
  times: "\\times",
  in: "\\in",
  or: "\\lor",
  and: "\\land",
};

const SIGNS: [string, string][] = [
  ["<=>", "\\iff "],
  ["=>", "\\implies "],
  ["->", "\\to "],
  ["<=", "\\le "],
  [">=", "\\ge "],
  ["!=", "\\ne "],
  ["~=", "\\approx "],
  ["+-", "\\pm "],
  ["*", "\\cdot "],
  [":", "\\mathbin{:}"],
  ["≤", "\\le "],
  ["≥", "\\ge "],
  ["≠", "\\ne "],
  ["≈", "\\approx "],
  ["±", "\\pm "],
  ["·", "\\cdot "],
  ["×", "\\times "],
  ["÷", "\\div "],
  ["−", "-"],
  ["°", "{}^\\circ "],
  ["π", "\\pi "],
  ["∞", "\\infty "],
  ["²", "^{2}"],
  ["³", "^{3}"],
];

const OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
/** Deeper than any formula, and far from what a browser can follow. */
const MAX_DEPTH = 60;

type Token = { kind: "atom" | "word" | "open" | "close" | "sign" | "space"; text: string };

function tokens(s: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const sign = SIGNS.find(([from]) => rest.startsWith(from));
    const number = /^\d+([.,]\d+)?/.exec(rest);
    const word = /^[A-Za-z]+/.exec(rest);
    const c = rest[0]!;
    if (/\s/.test(c)) {
      out.push({ kind: "space", text: " " });
      i++;
    } else if (sign) {
      out.push({ kind: "sign", text: sign[1] });
      i += sign[0].length;
    } else if (number) {
      out.push({ kind: "atom", text: number[0].replace(",", "{,}") });
      i += number[0].length;
    } else if (word) {
      const w = word[0];
      if (w === "sqrt" || w === "root" || w in WORDS) {
        out.push({ kind: "word", text: w });
        i += w.length;
      } else {
        // "xy" is x times y. Something longer is a word, such as "speed".
        const letters = w.length > 2 ? [`\\text{${w}}`] : [...w];
        for (const l of letters) out.push({ kind: "atom", text: l });
        i += w.length;
      }
    } else {
      if (c in OPEN) out.push({ kind: "open", text: c });
      else if (")]}".includes(c)) out.push({ kind: "close", text: c });
      else if ("^_/".includes(c)) out.push({ kind: "sign", text: c });
      else out.push({ kind: "sign", text: "\\#$%&~".includes(c) ? `\\${c === "\\" ? "" : c}` : c });
      i++;
    }
  }
  return out;
}

export function toTex(typed: string): string {
  const s = typed.trim();
  if (s.includes("\\")) return s;
  const list = tokens(s);
  let at = 0;
  const skip = () => {
    while (list[at]?.kind === "space") at++;
  };

  /** What was in the brackets that were read last. */
  let inside = "";
  /** One thing: a number, a letter, something in brackets, a root. `bare` leaves off its brackets. */
  const one = (bare: boolean, depth: number): string | null => {
    const t = list[at];
    if (!t || t.kind === "close" || depth > MAX_DEPTH) return null;
    if (t.kind === "open") {
      at++;
      const inner = many(depth + 1);
      const closed = list[at]?.kind === "close";
      if (closed) at++;
      inside = closed ? inner : "";
      if (bare && closed) return inner;
      const [l, r] = t.text === "{" ? ["\\{", "\\}"] : [t.text, OPEN[t.text]!];
      return closed ? `\\left${l}${inner}\\right${r}` : `${l}${inner}`;
    }
    if (t.kind === "word") {
      at++;
      if (t.text === "sqrt") {
        skip();
        return `\\sqrt{${one(true, depth + 1) ?? ""}}`;
      }
      if (t.text === "root") {
        // root(3)(x)
        skip();
        const n = one(true, depth + 1) ?? "";
        skip();
        return `\\sqrt[${n}]{${one(true, depth + 1) ?? ""}}`;
      }
      return `${WORDS[t.text]} `;
    }
    if (t.kind === "sign" && "^_/".includes(t.text)) return null;
    at++;
    return t.text;
  };

  /** A power or an index: the minus in x^-1 belongs to it. */
  const script = (depth: number) => {
    at++;
    skip();
    const minus = list[at]?.text === "-" ? (at++, "-") : "";
    return `${minus}${one(true, depth + 1) ?? ""}`;
  };
  const withScripts = (base: string, depth: number) => {
    let out = base;
    while (list[at] && "^_".includes(list[at]!.text)) {
      const mark = list[at]!.text;
      out += `${mark}{${script(depth)}}`;
    }
    return out;
  };

  /** What stands together without a space and without a sign: the 2x in 2x/3. */
  const run = (depth: number): { tex: string; whole: string } | null => {
    const from = at;
    let tex = "";
    let parts = 0;
    let bare = "";
    while (list[at] && (list[at]!.kind !== "sign" || parts === 0)) {
      if (list[at]!.kind === "space" || list[at]!.kind === "close") break;
      const isSign = list[at]!.kind === "sign";
      const inBrackets = list[at]!.kind === "open";
      const a = one(false, depth);
      if (a === null) break;
      if (inBrackets) bare = inside;
      const s = withScripts(a, depth);
      if (s !== a) bare = "";
      tex += s;
      parts++;
      if (isSign) return { tex, whole: tex };
    }
    if (at === from) return null;
    return { tex, whole: parts === 1 && bare ? bare : tex };
  };

  function many(depth: number): string {
    let out = "";
    while (at < list.length) {
      skip();
      const t = list[at];
      if (!t || t.kind === "close") break;
      if (t.kind === "sign" && "^_/".includes(t.text)) {
        // Nothing before it yet: an empty box, so that the rest can be seen while typing.
        if (t.text === "/") {
          at++;
          skip();
          out += `\\frac{\\square}{${run(depth)?.whole ?? "\\square"}}`;
        } else out += withScripts("\\square", depth);
        continue;
      }
      const r = run(depth);
      if (!r) break;
      let top = r;
      for (;;) {
        const back = at;
        skip();
        if (list[at]?.text !== "/") {
          at = back;
          break;
        }
        at++;
        skip();
        const under = run(depth)?.whole ?? "\\square";
        const tex = `\\frac{${top.whole}}{${under}}`;
        top = { tex, whole: tex };
      }
      out += top.tex;
    }
    return out;
  }

  let out = many(0);
  while (at < list.length) {
    // A bracket that was closed and never opened.
    out += list[at]!.kind === "close" ? list[at]!.text.replace("}", "\\}") : "";
    at++;
    out += many(0);
  }
  return out;
}
