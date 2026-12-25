"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { calculate, sayNumber, writtenOut } from "@/lib/board/expression";
import { cn } from "@/lib/cn";
import { addPicture } from "./scene";

const KEYS: [sign: string, name: string, what: string][] = [
  ["√", "square root", "sqrt("],
  ["^", "to the power of", "^"],
  ["π", "pi", "π"],
  ["sin", "sin, sine", "sin("],
  ["cos", "cos, cosine", "cos("],
  ["tan", "tan, tangent", "tan("],
  ["(", "open bracket", "("],
  [")", "close bracket", ")"],
];

/** For as long as the page is open, also when the panel closes in between. */
let kept: { sums: string[]; degrees: boolean } = { sums: [], degrees: true };

/** Works out a sum, and writes it on the board with its answer as a formula. */
export function Calculator({ api }: { api: ExcalidrawImperativeAPI }) {
  const [text, setText] = useState("");
  const [degrees, setDegrees] = useState(kept.degrees);
  const [sums, setSums] = useState(kept.sums);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const n = calculate(text, degrees);
  const answer = n === null ? null : sayNumber(n);

  function put(what: string) {
    const el = input.current;
    const at = el?.selectionStart ?? text.length;
    setText(text.slice(0, at) + what + text.slice(el?.selectionEnd ?? at));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + what.length, at + what.length);
    });
  }
  async function write() {
    if (n === null) return;
    const sum = text.replace(/=\s*$/, "").trim();
    const next = [sum, ...sums.filter((s) => s !== sum)].slice(0, 5);
    kept = { ...kept, sums: next };
    setSums(next);
    const { formulaPicture } = await import("./formula-picture");
    const formula = writtenOut(sum, n);
    const color = "#1e1e1e";
    const pic = formulaPicture(formula, color);
    if (!pic) throw new Error("unreadable");
    await addPicture(api, pic, { kind: "formula", text: formula, color });
    setText("");
    input.current?.focus();
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setFailed(false);
        write().catch(() => setFailed(true));
      }}
    >
      <input
        ref={input}
        data-first
        aria-label="Sum"
        value={text}
        maxLength={150}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="1/2 * 9.81 * 3^2"
        onChange={(e) => setText(e.target.value)}
        className="h-12 w-full rounded-md border border-border-strong bg-raised px-3 font-mono text-base"
      />
      <output
        aria-label="Answer"
        className="block min-h-10 text-right text-3xl font-semibold wrap-anywhere tabular-nums"
      >
        {answer === null ? null : <Answer text={answer} />}
      </output>
      <div className="grid grid-cols-8 gap-1">
        {KEYS.map(([sign, name, what]) => (
          <button
            key={sign}
            type="button"
            aria-label={name}
            onClick={() => put(what)}
            className="h-11 rounded-md bg-surface text-base hover:bg-accent-subtle"
          >
            {sign}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <select
          aria-label="Angles"
          value={degrees ? "degrees" : "radians"}
          onChange={(e) => {
            kept = { ...kept, degrees: e.target.value === "degrees" };
            setDegrees(kept.degrees);
          }}
          className="mr-auto h-11 rounded-md border border-border-strong bg-raised px-2 text-base"
        >
          <option value="degrees">Degrees</option>
          <option value="radians">Radians</option>
        </select>
        <Button type="submit" disabled={answer === null}>
          Add to whiteboard
        </Button>
      </div>
      <p role="alert" className="text-danger empty:hidden">
        {failed ? "Something went wrong. Try again." : ""}
      </p>
      {sums.length > 0 ? (
        <ul aria-label="Earlier sums" className="border-t border-border-subtle pt-2">
          {sums.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => {
                  setText(s);
                  input.current?.focus();
                }}
                className={cn(
                  "min-h-11 w-full truncate rounded-md px-2 text-left font-mono",
                  "hover:bg-surface",
                )}
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}

/** "3 × 10^(-19)" the way it is written by hand. */
function Answer({ text }: { text: string }) {
  const [digits, power] = text.split("^");
  return (
    <>
      {digits!.replace("-", "−")}
      {power ? <sup>{power.replace(/[()]/g, "").replace("-", "−")}</sup> : null}
    </>
  );
}
