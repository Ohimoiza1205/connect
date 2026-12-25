"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { Practice } from "@/lib/practice-link";
import { AutoVideo } from "./auto-video";
import { clips } from "./media";
import { PauseButton } from "./pause-button";
import { Replay } from "./replay";
import { You } from "./you";

/*
 * A practice run of joining a call as a guest (D-044), for anyone nervous before their first one.
 * Same screens, order and words as the real thing (components/call/prejoin.tsx, call-app.tsx and
 * toolbar.tsx), so keep them in step. It never touches the camera or microphone, and the name
 * stays in this page.
 */

type Step = "link" | "ready" | "waiting" | "call" | "left";
const order: Step[] = ["link", "ready", "waiting", "call", "left"];

/** How long Sam takes to open the door. */
const ADMIT_AFTER = 3200;

/** `made` is a practice call that somebody made for one person, with their drawing inside. */
export function PracticeCall({ made }: { made?: Practice }) {
  const host = made?.from ?? "Sam";
  const [step, setStep] = useState<Step>("link");
  const [name, setName] = useState("");
  const [asked, setAsked] = useState(false);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [tried, setTried] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const moved = useRef(false);
  const id = useId();

  function go(next: Step) {
    moved.current = true;
    if (next === "link") {
      setAsked(false);
      setMic(true);
      setCam(true);
      setTried(false);
    }
    setStep(next);
  }

  // Each step starts at its heading, for the keyboard and for screen readers.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    picture.current?.scrollIntoView({ block: "nearest" });
  }, [step]);

  useEffect(() => {
    if (step !== "waiting") return;
    const timer = window.setTimeout(() => go("call"), ADMIT_AFTER);
    return () => window.clearTimeout(timer);
  }, [step]);

  const nameMissing = asked && !name.trim();
  const title = {
    link: `${host} sent you a link.`,
    ready: made ? `Call with ${host}` : "Sunday call",
    waiting: made ? `On a real call, ${host} now sees you here` : "Sam can see that you are here",
    call: !tried ? "You are in. Try Mute." : mic ? "And now they can." : "Now nobody hears you.",
    left: made ? `You are ready for ${host}.` : "You left Sunday call",
  }[step];

  return (
    <div className="practice" data-step={step}>
      <div className="practice-top">
        <p>
          <span className="font-semibold">Practice.</span>{" "}
          <span className="max-sm:hidden">Your camera stays off, and</span>{" "}
          <span className="max-sm:first-letter:uppercase max-sm:inline-block">
            nobody is waiting.
          </span>
        </p>
        {step === "call" && !made ? <PauseButton /> : null}
        {step !== "link" && step !== "left" ? (
          <button type="button" className="stage-tool whitespace-nowrap" onClick={() => go("link")}>
            Start again
          </button>
        ) : null}
      </div>

      <div className="practice-body">
        <div ref={picture} className="practice-picture" data-made={made ? step : undefined}>
          {step === "link" ? (
            <div className="practice-message">
              <span className="practice-sender">
                {made ? <Initial name={host} /> : <AutoVideo clip={clips.sam} still />}
              </span>
              <div className="practice-bubble">
                <p>{made ? `Hello ${made.to}! Tap this:` : "Sunday call? Tap this:"}</p>
                <button type="button" className="practice-link" onClick={() => go("ready")}>
                  connect/m/
                  <wbr />
                  <span className="whitespace-nowrap">sun-dayc-all</span>
                </button>
              </div>
            </div>
          ) : step === "call" ? (
            <>
              {made ? (
                <Replay strokes={made.strokes} name={host} />
              ) : (
                <AutoVideo clip={clips.sam} />
              )}
              <span className="stage-name practice-name">{made ? `Drawn by ${host}` : "Sam"}</span>
              <div className="practice-you" data-on={cam}>
                {cam ? <You /> : <Initial name={name} />}
                <span className="stage-name">{name.trim()}</span>
                {mic ? null : <span className="practice-muted">Muted</span>}
              </div>
            </>
          ) : step === "left" ? (
            <You waving />
          ) : cam ? (
            <You />
          ) : (
            <Initial name={name} />
          )}
        </div>

        <div className="practice-side">
          <h3 ref={heading} tabIndex={-1} className="site-h2-stop outline-none">
            {title}
          </h3>

          {step === "link" ? <p>Links open in your browser. There is nothing to install.</p> : null}

          {step === "ready" ? (
            <form
              noValidate
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                setAsked(true);
                if (name.trim()) go("waiting");
                else field.current?.focus();
              }}
            >
              {made ? null : <p>With Sam</p>}
              <div>
                <label htmlFor={id} className="mb-1.5 block font-medium text-text">
                  Your name
                </label>
                <input
                  ref={field}
                  id={id}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  autoComplete="off"
                  aria-invalid={nameMissing || undefined}
                  aria-describedby={nameMissing ? `${id}-error` : undefined}
                  className="h-13 w-full rounded-lg border border-border-strong bg-white px-3.5 text-lg text-text outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
                />
                <p id={`${id}-error`} role="status" className="mt-1.5 text-danger empty:mt-0">
                  {nameMissing ? "Type your name first. Any name will do here." : null}
                </p>
              </div>
              <button type="submit" className="site-button site-button-lg w-full">
                Ask to join
              </button>
              <div className="flex flex-wrap gap-2">
                <Toggle on={mic} what="Mic" onClick={() => setMic(!mic)} />
                <Toggle on={cam} what="Camera" onClick={() => setCam(!cam)} />
              </div>
              <p>
                On a real call, your phone or browser may ask to use the camera and microphone.
                Choose Allow.
              </p>
            </form>
          ) : null}

          {step === "waiting" ? (
            <>
              <p>
                Nothing to do. {made ? "Here the door opens by itself." : "Sam opens the door."}
              </p>
              <span className="door-waiting" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet w-full"
                onClick={() => go("left")}
              >
                Leave
              </button>
            </>
          ) : null}

          {step === "call" ? (
            <>
              <p>
                {!tried
                  ? "It stops your sound until you press it again."
                  : mic
                    ? "That is all there is to it. Leave when you like."
                    : "Press Unmute when you want to talk."}
              </p>
              <div className="practice-tools">
                <button
                  type="button"
                  data-warn={!mic}
                  onClick={() => {
                    setMic(!mic);
                    setTried(true);
                  }}
                >
                  {mic ? "Mute" : "Unmute"}
                </button>
                <button type="button" data-warn={!cam} onClick={() => setCam(!cam)}>
                  {cam ? "Stop video" : "Start video"}
                </button>
                <button type="button" data-leave onClick={() => go("left")}>
                  Leave
                </button>
              </div>
            </>
          ) : null}

          {step === "left" ? (
            <>
              <p>
                {made
                  ? "The real one works the same way: open the link, type your name, ask to join."
                  : "You know how it works now. The real one works the same way."}
              </p>
              {made ? (
                <Link href="/draw" className="site-button site-button-lg">
                  Draw something back
                </Link>
              ) : null}
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet"
                onClick={() => go("link")}
              >
                Practice again
              </button>
            </>
          ) : null}
        </div>
      </div>
      {/* Pressing Mute changes the heading while focus stays on the button, so say it too. */}
      <p className="sr-only" aria-live="polite">
        {step === "call" && tried ? title : null}
      </p>
      <ol className="practice-dots" aria-hidden="true">
        {order.map((s) => (
          <li key={s} data-on={order.indexOf(s) <= order.indexOf(step)} />
        ))}
      </ol>
    </div>
  );
}

function Toggle({ on, what, onClick }: { on: boolean; what: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="practice-toggle"
      data-warn={!on}
      aria-label={`${what} ${on ? "on" : "off"}. Turn ${on ? "off" : "on"} ${what === "Mic" ? "microphone" : "camera"}`}
      onClick={onClick}
    >
      {what} {on ? "on" : "off"}
    </button>
  );
}

function Initial({ name }: { name: string }) {
  return <span className="practice-initial">{([...name.trim()][0] ?? "?").toUpperCase()}</span>;
}
