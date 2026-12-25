"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { problemFrom, recordingType, settingsPlace, whichBrowser } from "@/lib/media-help";
import { MAX_VOICE_SECONDS, voiceClock } from "@/lib/voice";

/** The voice message that is playing. Another one takes its turn. */
let playing: HTMLAudioElement | null = null;

/** Plays a voice message. The sound is fetched only when someone wants to hear it. */
export function VoiceNote({
  fileId,
  seconds,
  mine,
}: {
  fileId: string;
  seconds: number;
  mine: boolean;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"still" | "loading" | "playing" | "failed">("still");
  const [at, setAt] = useState(0);

  useEffect(
    () => () => {
      const el = audio.current;
      if (!el) return;
      el.pause();
      if (el.src) URL.revokeObjectURL(el.src);
    },
    [],
  );

  async function toggle() {
    const el = (audio.current ??= new Audio());
    if (!el.paused) return el.pause();
    try {
      if (!el.src) {
        // Safari plays only what a press started, and forgets the press while the sound is on its
        // way. This tells it that the press was for this one.
        el.load();
        setState("loading");
        const res = await fetch(`/api/files/${fileId}`);
        if (!res.ok) throw new Error();
        el.ontimeupdate = () => setAt(el.currentTime);
        el.onplay = () => setState("playing");
        el.onpause = () => setState("still");
        el.onended = () => {
          setState("still");
          setAt(0);
        };
        el.src = URL.createObjectURL(await res.blob());
      }
      if (playing !== el) playing?.pause();
      playing = el;
      await el.play();
    } catch (e) {
      // It is here now, and the browser wants one more press.
      setState(e instanceof Error && e.name === "NotAllowedError" ? "still" : "failed");
    }
  }

  return (
    <div className="flex min-w-48 items-center gap-3">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={`${state === "playing" ? "Pause" : "Play"} voice message, ${voiceClock(seconds)}`}
        className={cn(
          "-my-1 -ml-1.5 grid size-11 shrink-0 place-items-center rounded-full",
          mine ? "bg-on-accent/15 hover:bg-on-accent/25" : "bg-raised hover:bg-accent-subtle",
        )}
      >
        <AppIcon name={state === "playing" ? "pause" : "play"} size={22} />
      </button>
      {state === "failed" ? (
        <span role="alert" className="text-sm">
          It could not be played.{" "}
          <a href={`/api/files/${fileId}`} className="font-medium underline">
            Download it
          </a>
        </span>
      ) : (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "h-1 flex-1 rounded-full",
              mine ? "bg-on-accent/35" : "bg-border-strong/50",
            )}
          >
            <span
              className="block h-full rounded-full bg-current"
              style={{ width: `${Math.min(100, (at / seconds) * 100)}%` }}
            />
          </span>
          <span className="text-sm tabular-nums">
            {voiceClock(state === "playing" || at > 0 ? at : seconds)}
          </span>
        </>
      )}
    </div>
  );
}

type Recording = { blob: Blob; seconds: number };

/** The row that takes the place of the box while a voice message is being recorded. */
export function VoiceRecorder({
  send,
  done,
}: {
  /** Resolves to what went wrong, or null. */
  send: (r: Recording) => Promise<string | null>;
  done: (problem: string | null) => void;
}) {
  const [state, setState] = useState<"asking" | "recording" | "full" | "sending">("asking");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const kept = useRef<Recording | null>(null);
  const after = useRef<(() => void) | null>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const finish = useRef(done);
  useEffect(() => {
    finish.current = done;
  });

  useEffect(() => {
    let left = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (left) return stream.getTracks().forEach((t) => t.stop());
        const type = recordingType(false, (t) => MediaRecorder.isTypeSupported(t));
        const made = new MediaRecorder(stream, {
          ...(type ? { mimeType: type } : {}),
          audioBitsPerSecond: 32_000,
        });
        const pieces: Blob[] = [];
        const began = performance.now();
        const passed = () => (performance.now() - began) / 1000;
        made.ondataavailable = (e) => {
          if (e.data.size > 0) pieces.push(e.data);
        };
        made.onstop = () => {
          clearInterval(timer);
          stream?.getTracks().forEach((t) => t.stop());
          kept.current = {
            blob: new Blob(pieces, { type: made.mimeType }),
            seconds: Math.min(MAX_VOICE_SECONDS, passed()),
          };
          if (after.current) after.current();
          else setState("full");
        };
        made.start();
        recorder.current = made;
        timer = setInterval(() => {
          setSeconds(passed());
          if (passed() >= MAX_VOICE_SECONDS && made.state !== "inactive") made.stop();
        }, 250);
        setState("recording");
        sendButton.current?.focus();
      } catch (e) {
        stream?.getTracks().forEach((t) => t.stop());
        if (left) return;
        const why = problemFrom(e);
        finish.current(
          why === "none"
            ? "No microphone was found."
            : why === "busy"
              ? "Another app is using your microphone."
              : why === "blocked" || why === "system"
                ? `Your microphone is blocked. ${settingsPlace(whichBrowser(navigator.userAgent, navigator.maxTouchPoints))} and allow it.`
                : "Your microphone could not be used. Please try again.",
        );
      }
    })();
    return () => {
      left = true;
      clearInterval(timer);
      after.current = () => undefined;
      if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const sendIt = useCallback(async () => {
    const r = kept.current;
    if (!r) return;
    setState("sending");
    setProblem(null);
    const wrong = await send(r);
    if (!wrong) return done(null);
    // The recording is still here, to be sent again.
    setProblem(wrong);
    setState("full");
  }, [send, done]);

  return (
    <div role="group" aria-label="Voice message">
      {problem ? (
        <p role="alert" className="mb-2 text-sm text-danger">
          {problem}
        </p>
      ) : null}
      <div className="flex min-h-12 items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "size-3 shrink-0 rounded-full",
            state === "recording" ? "bg-danger motion-safe:animate-pulse" : "bg-border-strong",
          )}
        />
        <p className="min-w-0 flex-1 text-text-2">
          <span role="status">
            {
              {
                asking: "Asking for your microphone",
                recording: "Recording",
                full: problem ? "Not sent" : "3 minutes is the longest",
                sending: "Sending",
              }[state]
            }
          </span>{" "}
          <span className="tabular-nums">{state === "asking" ? "" : voiceClock(seconds)}</span>
        </p>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="px-3"
          disabled={state === "sending"}
          onClick={() => done(null)}
        >
          Discard
        </Button>
        <Button
          ref={sendButton}
          type="button"
          size="lg"
          className="px-4"
          disabled={state === "asking" || state === "sending"}
          onClick={() => {
            if (recorder.current?.state === "recording") {
              after.current = () => void sendIt();
              recorder.current.stop();
            } else void sendIt();
          }}
        >
          <AppIcon name="send" />
          <span className="max-sm:sr-only">Send</span>
        </Button>
      </div>
    </div>
  );
}
