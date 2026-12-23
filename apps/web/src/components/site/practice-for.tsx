"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { followLinkCode } from "@/lib/link-code";
import type { PassStroke } from "@/lib/pass-drawing";
import {
  cleanName,
  decodePractice,
  encodePractice,
  isName,
  type Practice,
} from "@/lib/practice-link";
import { Drawing } from "./lesson/drawing";
import { BLANK, penPath } from "./lesson/drawing-model";
import { scenes } from "./lesson/scenes";
import { PracticeCall } from "./practice-call";
import { handLink, type Sent } from "./send-link";
import { SentNote } from "./sent-note";
import { SMILE } from "./smile";

/*
 * A practice call made for one person (round 28). Whoever is good at this makes it, with a
 * drawing. Whoever is nervous opens it, and the drawing waits for them inside the call.
 */
export function PracticeFor() {
  /** Undefined until the link has been looked at, which only the browser can do. */
  const [code, setCode] = useState<string>();
  useEffect(() => followLinkCode(setCode), []);
  const made = code ? decodePractice(code) : null;
  // Another link starts its own practice from the beginning.
  return made ? <Made key={code} {...made} /> : <Make broken={Boolean(code)} />;
}

function Made(p: Practice) {
  return (
    <>
      <h1 className="site-h1 max-w-4xl [overflow-wrap:anywhere]">
        {p.to}, {p.from} made this for you.
      </h1>
      <p className="mt-5 mb-9 max-w-2xl text-[1.1875rem] leading-relaxed text-text-2">
        Practise joining a call, as often as you like. Nobody is waiting. Not sure {p.from} sent it?
        Call them and ask.
      </p>
      <PracticeCall made={p} />
      <p className="mt-6 max-w-2xl text-text-2">
        Anyone can make a page like this and type any name, and we cannot see it.
      </p>
    </>
  );
}

function Make({ broken }: { broken: boolean }) {
  const id = useId();
  const [to, setTo] = useState("");
  const [from, setFrom] = useState("");
  const [strokes, setStrokes] = useState<PassStroke[]>([]);
  const [asked, setAsked] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [look, setLook] = useState(false);
  const fields = { to: useRef<HTMLInputElement>(null), from: useRef<HTMLInputElement>(null) };
  const back = useRef<HTMLButtonElement>(null);
  const see = useRef<HTMLButtonElement>(null);
  const names = { to: to.trim(), from: from.trim() };
  const drawn = strokes.length > 0 ? strokes : SMILE;

  function ready() {
    setAsked(true);
    if (isName(names.to) && isName(names.from)) return true;
    fields[isName(names.to) ? "from" : "to"].current?.focus();
    return false;
  }
  function send() {
    if (!ready()) return;
    const code = encodePractice({ ...names, strokes: drawn });
    if (!code) return setSent({ how: "big" });
    void handLink(`${window.location.origin}/practice#${code}`).then(setSent);
  }
  // Back, on the phone or in the browser, closes the look and keeps what was made.
  useEffect(() => {
    const moved = (e: PopStateEvent) => {
      if (window.location.hash === "#main") return;
      setLook(Boolean((e.state as { look?: true } | null)?.look));
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, []);
  const looked = useRef(false);
  useEffect(() => {
    if (look) back.current?.focus();
    else if (looked.current) see.current?.focus();
    looked.current = look;
  }, [look]);

  if (look && isName(names.to) && isName(names.from)) {
    return (
      <>
        <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            ref={back}
            type="button"
            className="site-button site-button-quiet"
            onClick={() => window.history.back()}
          >
            Back to making it
          </button>
          <p className="text-text-2">This is what {names.to} gets.</p>
        </div>
        <Made {...names} strokes={drawn} />
      </>
    );
  }
  const field = (which: "to" | "from", label: string, value: string, set: (v: string) => void) => {
    const missing = asked && !isName(value.trim());
    return (
      <div>
        <label htmlFor={`${id}-${which}`} className="mb-1.5 block font-medium">
          {label}
        </label>
        <input
          ref={fields[which]}
          id={`${id}-${which}`}
          value={value}
          onChange={(e) => {
            set(cleanName(e.target.value));
            setSent(null);
          }}
          autoComplete="off"
          aria-invalid={missing || undefined}
          aria-describedby={missing ? `${id}-${which}-missing` : undefined}
          className="h-13 w-full rounded-lg border border-border-strong bg-white px-3.5 text-lg outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
        />
        {missing ? (
          <p id={`${id}-${which}-missing`} className="mt-1.5 text-danger">
            {which === "to" ? "Type what you call them." : "Type what they call you."}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div className="practice-make">
      <div className="practice-make-words">
        <h1 className="site-h1">
          {broken ? "This link is not whole." : "Make their first call easy."}
        </h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
          {broken
            ? "Part of it got lost on the way. Ask for it again, or make one yourself."
            : "Send a practice call to someone who is nervous about it. Nobody waits inside, only your drawing."}
        </p>
        <div className="mt-7 grid gap-5">
          {field("to", "Who is it for? Dad, Aunt Bea, \u2026", to, setTo)}
          {field("from", "Your name, as they know you", from, setFrom)}
        </div>
      </div>
      <div className="practice-make-board">
        <div className="keepsake-board">
          <Drawing
            scene={scenes.family}
            plain
            slices={BLANK}
            strokes={strokes.map((s, i) => ({ id: i, points: s.points, d: penPath(s.points) }))}
            drawHere={strokes.length === 0}
            interactive={{
              tool: "pen",
              onSlice: () => {},
              onStroke: (points) => {
                setStrokes((s) => [...s, { points: [...points] }]);
                setSent(null);
              },
            }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
          <button
            type="button"
            className="stage-tool"
            disabled={strokes.length === 0}
            onClick={() => {
              setStrokes(strokes.slice(0, -1));
              setSent(null);
            }}
          >
            Undo
          </button>
          <p className="text-text-2">Draw nothing, and they get a smile.</p>
        </div>
      </div>
      <div className="practice-make-send">
        <div className="flex flex-wrap gap-3">
          <button type="button" className="site-button site-button-lg max-sm:w-full" onClick={send}>
            {names.to ? `Send it to ${names.to}` : "Send it"}
          </button>
          <button
            ref={see}
            type="button"
            className="site-button site-button-lg site-button-quiet max-sm:w-full"
            onClick={() => {
              if (!ready()) return;
              window.history.pushState({ ...window.history.state, look: true }, "");
              setLook(true);
              window.scrollTo(0, 0);
            }}
          >
            See it first
          </button>
        </div>
        <SentNote
          sent={sent}
          inside="The names and the drawing are"
          full="There are too many lines to fit in a link. Take a few back with Undo."
        />
        <p className="mt-2 text-text-2">
          Practising yourself?{" "}
          <Link href="/help#practice" className="site-link">
            Start here
          </Link>
        </p>
      </div>
    </div>
  );
}
