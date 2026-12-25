"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  insideAnotherApp,
  problemFrom,
  recordingType,
  unblockSteps,
  whichBrowser,
  type Problem,
} from "@/lib/media-help";
import { CopyButton } from "./copy-button";
import { You } from "./you";

/*
 * A real check of camera, microphone and speaker before a call (D-057). The person says hello and
 * sees and hears themselves as others will. Devices start only after a press and stop as soon as
 * the hello is recorded, which also lets an iPhone play it at full volume. The recording lives in
 * this page's memory and goes away with it. Nothing is sent or stored.
 */

type Step = "start" | "asking" | "ready" | "soon" | "recording" | "listen" | "done" | "problem";
const order: Step[] = ["start", "ready", "listen", "done"];
const liveSteps: Step[] = ["ready", "soon", "recording"];
const HELLO_MS = 4000;
/** Average loudness (0 to 255) that counts as somebody talking. */
const HEARD = 4;
/** Average brightness (0 to 255) under which the picture is as good as black. */
const DARK = 10;

/** Time to breathe in before the hello, and for a screen reader to finish speaking. */
const COUNT_MS = 750;

type Have = { cam: boolean; mic: boolean };
/** Why one of the two is not there, when the other is. */
type Without = "none" | "busy" | "skipped";

export function DeviceCheck() {
  const [step, setStep] = useState<Step>("start");
  const [have, setHave] = useState<Have>({ cam: false, mic: false });
  const [without, setWithout] = useState<Without>("none");
  const [problem, setProblem] = useState<Problem>("unknown");
  /** What was asked for when it went wrong, and which of it the browser refuses. */
  const [wanted, setWanted] = useState<Have>({ cam: true, mic: true });
  const [refused, setRefused] = useState<Have>({ cam: false, mic: false });
  const [count, setCount] = useState(3);
  const [silent, setSilent] = useState(false);
  const [dark, setDark] = useState(false);
  const [played, setPlayed] = useState<"no" | "playing" | "yes">("no");
  const [unheard, setUnheard] = useState(false);
  const [canRecord, setCanRecord] = useState(true);

  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const live = useRef<HTMLVideoElement>(null);
  const replay = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const sound = useRef<AudioContext | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const clip = useRef<string | null>(null);
  const loudest = useRef(0);
  /** Whether this browser let us measure at all. Without that, silence says nothing. */
  const measured = useRef(false);
  const timers = useRef<number[]>([]);
  /** Goes up whenever everything is let go, so that a late answer cannot turn a camera on. */
  const run = useRef(0);
  const moved = useRef(false);
  const unanswered = useRef(false);

  const letGo = useCallback(() => {
    run.current += 1;
    timers.current.forEach((t) => window.clearInterval(t));
    timers.current = [];
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    recorder.current = null;
    stream.current?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    stream.current = null;
    void sound.current?.close().catch(() => undefined);
    sound.current = null;
    if (live.current) live.current.srcObject = null;
  }, []);

  const forget = useCallback(() => {
    if (clip.current) URL.revokeObjectURL(clip.current);
    clip.current = null;
  }, []);

  function go(next: Step) {
    moved.current = true;
    setStep(next);
  }

  const fail = useCallback(
    (what: Problem) => {
      letGo();
      setProblem(what);
      go("problem");
    },
    [letGo],
  );

  // Leaving the page, or putting it away, always turns the camera and microphone off.
  useEffect(() => {
    const away = () => {
      if (document.visibilityState !== "hidden" || !stream.current) return;
      letGo();
      go("start");
    };
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", letGo);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", letGo);
      letGo();
      forget();
      audioSession("auto");
    };
  }, [letGo, forget]);

  useEffect(() => {
    // Not once the recording runs: a screen reader would talk over the hello.
    if (!moved.current || step === "recording") return;
    heading.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView({ block: "nearest" });
  }, [step]);

  // The picture appears together with its step.
  useEffect(() => {
    const video = live.current;
    if (!video || !stream.current || !liveSteps.includes(step)) return;
    if (video.srcObject !== stream.current) video.srcObject = stream.current;
    void video.play().catch(() => undefined);
  }, [step]);

  // The hello is ready: its first frame shows before it plays.
  useEffect(() => {
    if (step === "listen" && replay.current && clip.current) replay.current.src = clip.current;
  }, [step]);

  async function start(want: Have = { cam: true, mic: true }) {
    letGo();
    forget();
    setSilent(false);
    setDark(false);
    setUnheard(false);
    setPlayed("no");
    setWanted(want);
    const mine = run.current;
    const insideApp = insideAnotherApp(navigator.userAgent);
    if (!navigator.mediaDevices?.getUserMedia) return fail("inside-app");
    // Made during the press itself, or some browsers keep it silent.
    const context = new AudioContext();
    sound.current = context;
    audioSession("auto");
    go("asking");
    let got: MediaStream;
    try {
      const answer = await ask(want);
      got = answer.stream;
      setWithout(want.cam ? answer.without : "skipped");
    } catch (error) {
      const [cam, mic] = await Promise.all([
        want.cam ? permission("camera") : null,
        want.mic ? permission("microphone") : null,
      ]);
      if (mine !== run.current) return;
      const no = { cam: cam === "denied", mic: mic === "denied" };
      let what = problemFrom(error, {
        insideApp,
        permission: no.cam || no.mic ? "denied" : cam === "prompt" ? cam : mic,
      });
      // Some browsers refuse without asking again. The second time, "choose Allow" is no help.
      if (what === "unanswered" && unanswered.current) what = "blocked";
      unanswered.current = what === "unanswered";
      setRefused(no);
      return fail(what);
    }
    unanswered.current = false;
    // They left while the browser was still asking.
    if (mine !== run.current) return got.getTracks().forEach((t) => t.stop());
    // The question itself can hide the page for a moment, so this looks only once it is answered.
    if (document.visibilityState === "hidden") {
      got.getTracks().forEach((t) => t.stop());
      letGo();
      return go("start");
    }
    stream.current = got;
    got.getTracks().forEach((t) => (t.onended = () => fail("stopped")));
    const found = { cam: got.getVideoTracks().length > 0, mic: got.getAudioTracks().length > 0 };
    setHave(found);
    setCanRecord(typeof MediaRecorder !== "undefined");
    if (found.mic) watchSound(context, got);
    if (found.cam) watchPicture();
    go("ready");
  }

  function watchSound(context: AudioContext, from: MediaStream) {
    void context.resume().catch(() => undefined);
    const ear = context.createAnalyser();
    ear.fftSize = 256;
    try {
      context.createMediaStreamSource(new MediaStream(from.getAudioTracks())).connect(ear);
    } catch {
      // A headset can run at another rate than the speaker, which some browsers refuse to join.
      return;
    }
    const data = new Uint8Array(ear.frequencyBinCount);
    timers.current.push(
      window.setInterval(() => {
        // Firefox keeps this waiting on a computer without a speaker, though the microphone works.
        if (context.state !== "running") return;
        measured.current = true;
        ear.getByteFrequencyData(data);
        const loud = data.reduce((a, b) => a + b, 0) / data.length;
        loudest.current = Math.max(loudest.current, loud);
        root.current?.style.setProperty("--level", String(Math.min(1, loud / 40)));
      }, 80),
    );
  }

  /** A covered lens gives a black picture that people blame on the call. */
  function watchPicture() {
    const small = document.createElement("canvas");
    small.width = 16;
    small.height = 9;
    const pen = small.getContext("2d", { willReadFrequently: true });
    let darkFor = 0;
    timers.current.push(
      window.setInterval(() => {
        const video = live.current;
        if (!pen || !video?.videoWidth) return;
        pen.drawImage(video, 0, 0, 16, 9);
        const { data } = pen.getImageData(0, 0, 16, 9);
        let light = 0;
        for (let i = 0; i < data.length; i += 4) light += data[i]! + data[i + 1]! + data[i + 2]!;
        darkFor = light / (16 * 9 * 3) < DARK ? darkFor + 1 : 0;
        setDark(darkFor >= 4);
      }, 500),
    );
  }

  function countIn() {
    setSilent(false);
    setCount(3);
    go("soon");
    [2, 1].forEach((n, i) =>
      timers.current.push(window.setTimeout(() => setCount(n), COUNT_MS * (i + 1))),
    );
    timers.current.push(window.setTimeout(record, COUNT_MS * 3));
  }

  function record() {
    const from = stream.current;
    if (!from) return;
    const mine = run.current;
    const type = recordingType(have.cam, (t) => MediaRecorder.isTypeSupported(t));
    let made: MediaRecorder;
    try {
      made = new MediaRecorder(from, type ? { mimeType: type } : undefined);
    } catch {
      setCanRecord(false);
      return go("ready");
    }
    const pieces: Blob[] = [];
    made.ondataavailable = (e) => {
      if (e.data.size > 0) pieces.push(e.data);
    };
    made.onerror = () => fail("unknown");
    made.onstop = () => {
      if (mine !== run.current) return;
      if (measured.current && loudest.current < HEARD) {
        recorder.current = null;
        setSilent(true);
        go("ready");
        return;
      }
      letGo();
      audioSession("playback");
      clip.current = URL.createObjectURL(new Blob(pieces, { type: made.mimeType || type }));
      go("listen");
    };
    recorder.current = made;
    loudest.current = 0;
    measured.current = false;
    setSilent(false);
    made.start();
    go("recording");
    timers.current.push(
      window.setTimeout(() => {
        if (made.state !== "inactive") made.stop();
      }, HELLO_MS),
    );
  }

  async function play() {
    const video = replay.current;
    if (!video) return;
    setUnheard(false);
    setPlayed("playing");
    video.currentTime = 0;
    await video.play().catch(() => setPlayed("no"));
  }

  const both = have.cam && have.mic;
  /** Without a camera there is nothing left to check. With a blocked one there is. */
  const complete = have.cam || without === "none";
  const title = {
    start: "Ready when you are",
    asking: "Now choose Allow",
    ready: silent ? "We did not hear you" : readyTitle(have, without),
    soon: "Get ready to say hello",
    recording: "Say hello now",
    listen:
      played === "yes"
        ? "Did you hear yourself?"
        : have.cam
          ? "Now see it as they will"
          : "Now hear it as they will",
    done: both ? "Your camera and sound work" : "Your sound works",
    problem: titleFor(problem, wanted, refused),
  }[step];

  const showLive = have.cam && liveSteps.includes(step);
  const showReplay = step === "listen";

  return (
    <div ref={root} className="practice check" data-step={step}>
      <div className="practice-top">
        <p>
          <span className="font-semibold max-sm:hidden">This is only you.</span> Nothing is sent or
          kept.
        </p>
        {liveSteps.includes(step) ? (
          <button
            type="button"
            className="stage-tool whitespace-nowrap"
            onClick={() => {
              letGo();
              go("start");
            }}
          >
            Stop
          </button>
        ) : null}
      </div>
      <div className="practice-body">
        <div className="practice-picture check-picture" data-live={showLive || showReplay}>
          {showLive ? (
            <video
              ref={live}
              className="check-live"
              muted
              playsInline
              aria-label="Your camera, live"
            />
          ) : showReplay ? (
            <video
              ref={replay}
              playsInline
              preload="auto"
              aria-label="Your hello, played back"
              className={have.cam ? undefined : "check-sound-only"}
              onEnded={() => setPlayed("yes")}
              onPause={(e) => {
                // A phone call or unplugged headphones can stop it half way.
                if (!e.currentTarget.ended) setPlayed("no");
              }}
              onError={() => {
                // Camera and microphone have shown that they work by now. Only this part did not.
                setCanRecord(false);
                go("done");
              }}
            />
          ) : (
            <You waving={step === "done"} />
          )}
          {showReplay && !have.cam ? <You /> : null}
          {step === "soon" ? (
            <span key={count} className="check-count" aria-hidden="true">
              {count}
            </span>
          ) : null}
          {step === "recording" ? <span className="check-countdown" aria-hidden="true" /> : null}
        </div>

        <div className="practice-side">
          <h2 ref={heading} tabIndex={-1} className="site-h2-stop outline-none">
            {title}
          </h2>

          {step === "start" ? (
            <>
              <p>
                Your browser will ask to use your camera and microphone.{" "}
                <strong className="font-semibold text-text">Choose Allow.</strong>
              </p>
              <button
                type="button"
                className="site-button site-button-lg w-full"
                onClick={() => void start()}
              >
                Start
              </button>
            </>
          ) : null}

          {step === "asking" ? (
            <>
              <p>Your browser is asking right now. It needs your yes to go on.</p>
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet"
                onClick={() => {
                  letGo();
                  go("start");
                }}
              >
                Go back
              </button>
            </>
          ) : null}

          {step === "ready" ? (
            <>
              {!have.mic ? (
                <p>
                  People would see you but not hear you.{" "}
                  {without === "busy"
                    ? "Close other calls first."
                    : "If yours plugs in, plug it in."}
                </p>
              ) : silent ? (
                <p>
                  Come a little closer and speak up. If you use headphones, try once without them.
                </p>
              ) : dark ? (
                <p>Your picture is very dark. Is something covering the camera?</p>
              ) : !have.cam ? (
                <p>{soundOnly[without]}</p>
              ) : canRecord ? (
                <p>We play it back, so you see and hear what they will.</p>
              ) : (
                <p>The blue bar moves when we hear you.</p>
              )}
              {have.mic ? <Level /> : null}
              {!have.mic ? (
                <button
                  type="button"
                  className="site-button site-button-lg w-full"
                  onClick={() => void start()}
                >
                  Try again
                </button>
              ) : canRecord ? (
                <button
                  type="button"
                  className="site-button site-button-lg w-full"
                  onClick={countIn}
                >
                  {silent ? "Say hello again" : "Record my hello"}
                </button>
              ) : (
                <button
                  type="button"
                  className="site-button site-button-lg w-full"
                  onClick={() => {
                    letGo();
                    go("done");
                  }}
                >
                  The bar moves
                </button>
              )}
            </>
          ) : null}

          {step === "soon" || step === "recording" ? (
            <>
              <p>Four seconds. Anything you like.</p>
              <Level />
            </>
          ) : null}

          {step === "listen" ? (
            <>
              <p>
                {unheard
                  ? "Turn the sound up on your phone or computer. If you wear headphones or hearing aids, the sound may be going there."
                  : played === "yes"
                    ? have.cam
                      ? "That is how you look and sound to them."
                      : "That is how you sound to them."
                    : "Your camera and microphone are off again."}
              </p>
              {played === "yes" && !unheard ? (
                <div className="flex w-full gap-2">
                  <button
                    type="button"
                    className="site-button site-button-lg flex-1"
                    onClick={() => go("done")}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className="site-button site-button-lg site-button-quiet flex-1"
                    onClick={() => setUnheard(true)}
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="site-button site-button-lg w-full"
                  aria-disabled={played === "playing"}
                  onClick={() => {
                    if (played !== "playing") void play();
                  }}
                >
                  {played === "playing" ? "Playing" : unheard ? "Play it again" : "Play my hello"}
                </button>
              )}
            </>
          ) : null}

          {step === "done" ? (
            <>
              <p>
                {canRecord
                  ? ""
                  : "We could not play it back in this browser, so check that your sound is turned up. "}
                {complete
                  ? "Everything is off now. On the call your browser may ask once more. Choose Allow again."
                  : without === "busy"
                    ? "Nobody would see you yet. Close other apps that show video, then try your camera."
                    : "Nobody would see you yet, because your camera is still blocked."}
              </p>
              {complete ? (
                <Link href="/help#practice" className="site-button site-button-lg">
                  Practice joining a call
                </Link>
              ) : (
                <button
                  type="button"
                  className="site-button site-button-lg"
                  onClick={() => void start()}
                >
                  Now my camera
                </button>
              )}
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet"
                onClick={() => {
                  forget();
                  go("start");
                }}
              >
                Check again
              </button>
            </>
          ) : null}

          {step === "problem" ? (
            <>
              <ProblemHelp problem={problem} />
              {problem === "inside-app" ? (
                <CopyButton text={`${window.location.origin}/check`} label="Copy the link" />
              ) : (
                <button
                  type="button"
                  className="site-button site-button-lg w-full"
                  onClick={() => void start()}
                >
                  Try again
                </button>
              )}
              {wanted.cam && !refused.mic && (problem === "blocked" || problem === "busy") ? (
                <button
                  type="button"
                  className="site-button site-button-lg site-button-quiet w-full"
                  onClick={() => void start({ cam: false, mic: true })}
                >
                  Check only my sound
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      {/* These change while focus stays where it is, so they are said as well. */}
      <p className="sr-only" aria-live="polite">
        {step === "listen" && played === "yes" ? `${title} ${unheard ? "" : "Yes or No."}` : null}
        {step === "ready" && dark && !silent ? "Your picture is very dark." : null}
      </p>
      <ol className="practice-dots check-dots" aria-hidden="true">
        {order.map((s) => (
          <li key={s} data-on={order.indexOf(s) <= reached(step)} />
        ))}
      </ol>
    </div>
  );
}

function reached(step: Step): number {
  if (step === "soon" || step === "recording") return order.indexOf("ready");
  if (step === "asking" || step === "problem") return 0;
  return order.indexOf(step);
}

function Level() {
  return (
    <span className="check-level" aria-hidden="true">
      <span />
    </span>
  );
}

const problemTitle: Record<Problem, string> = {
  blocked: "The camera or microphone is blocked",
  unanswered: "The question was closed",
  system: "Your device is saying no",
  "inside-app": "Open this in your browser",
  none: "We found no camera or microphone",
  busy: "Another app is using your camera and microphone",
  stopped: "Your camera or microphone stopped",
  unknown: "That did not work",
};

const soundOnly: Record<Without, string> = {
  none: "We found no camera. People will hear you but not see you, and that is fine.",
  busy: "Another app is using your camera, so this checks only your sound.",
  skipped: "This checks only your sound. Your camera comes after.",
};

function readyTitle(have: Have, without: Without): ReactNode {
  if (!have.cam) return "Say hello";
  if (!have.mic)
    return without === "busy"
      ? "Another app is using your microphone"
      : "We see you, but there is no microphone";
  return (
    <>
      There you are. <br />
      Say hello.
    </>
  );
}

function titleFor(problem: Problem, wanted: Have, refused: Have): string {
  if (problem === "blocked" && refused.cam !== refused.mic)
    return `The ${refused.cam ? "camera" : "microphone"} is blocked`;
  if (!wanted.cam) {
    if (problem === "blocked") return "The microphone is blocked";
    if (problem === "busy") return "Another app is using your microphone";
    if (problem === "none") return "We found no microphone";
  }
  return problemTitle[problem];
}

function ProblemHelp({ problem }: { problem: Problem }) {
  if (problem === "blocked")
    return (
      <ol className="check-steps">
        {unblockSteps(whichBrowser(navigator.userAgent, navigator.maxTouchPoints)).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    );
  const text: Record<Exclude<Problem, "blocked">, string> = {
    unanswered: "Press Try again. When your browser asks, choose Allow.",
    system:
      "In your phone's or computer's own settings, look for Privacy. Let your browser use the camera and microphone there.",
    "inside-app":
      "This page cannot use the camera where it is now. Copy the link, open Safari or Chrome, and paste it at the top.",
    none: "If yours plugs in, check the cable. Then try again.",
    busy: "Close other calls and apps that show video, then try again.",
    stopped: "It may have been unplugged, or used by another app.",
    unknown: "Load this page again. If it still fails, try Chrome, Edge, Firefox or Safari.",
  };
  return <p>{text[problem]}</p>;
}

/** Both at once, so there is one question. If one is missing or in use, the other alone. */
async function ask(want: Have): Promise<{ stream: MediaStream; without: Without }> {
  const get = (cam: boolean, mic: boolean) =>
    navigator.mediaDevices.getUserMedia({
      video: cam ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      audio: mic ? { echoCancellation: true, noiseSuppression: true } : false,
    });
  try {
    return { stream: await get(want.cam, want.mic), without: "none" };
  } catch (error) {
    const name = error instanceof Error || error instanceof DOMException ? error.name : "";
    const without = name === "NotReadableError" ? "busy" : "none";
    if (!want.cam || (name !== "NotFoundError" && without !== "busy")) throw error;
    const stream = await get(false, true)
      .catch(() => get(true, false))
      .catch(() => Promise.reject(error));
    return { stream, without };
  }
}

async function permission(name: "camera" | "microphone"): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: name as PermissionName })).state;
  } catch {
    return null;
  }
}

/** Safari only: after a recording it would otherwise play back quietly, as in a phone call. */
function audioSession(type: "auto" | "playback") {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try {
    if (session) session.type = type;
  } catch {
    // Not every version lets a page choose.
  }
}
