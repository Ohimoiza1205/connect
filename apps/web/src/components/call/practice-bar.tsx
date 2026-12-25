"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { reportFailure } from "@/lib/report-problem";
import { CallIcon } from "./icons";
import { listen, practiceStudent, type Student } from "./practice-student";

const STEPS = ["admit", "sound", "mute", "board", "hand", "end"] as const;
type Step = (typeof STEPS)[number];

/** Quieter than this and nobody would hear a word. */
const SILENCE = 0.015;
const SPEAK_MS = 4000;

type Sound = "ready" | "speak" | "back" | "heard" | "silent" | "failed";

/**
 * What to try next in a practice call: one line above the controls, ticked off by doing it with
 * the real buttons (D-095).
 */
export function PracticeBar(props: {
  code: string;
  /** The student is in the call. */
  here: boolean;
  handUp: boolean;
  micOn: boolean;
  boardOpen: boolean;
  /** The microphone as it is sent, or null while it is off. */
  mic: () => MediaStreamTrack | null;
}) {
  const { here, handUp, micOn, boardOpen } = props;
  const [step, setStep] = useState<Step>("admit");
  const [sound, setSound] = useState<Sound>("ready");
  const [absent, setAbsent] = useState(false);
  const [round, setRound] = useState(0);
  const student = useRef<Student | null>(null);
  const audio = useRef<AudioContext | null>(null);
  /** What has been seen since the step began: muted, or the hand in the air. */
  const seen = useRef(false);

  useEffect(() => {
    const s = practiceStudent(props.code);
    student.current = s;
    let gone = false;
    s.join()
      .then((ok) => !gone && !ok && setAbsent(true))
      .catch(() => {
        if (gone) return;
        setAbsent(true);
        reportFailure("practice_call");
      });
    return () => {
      gone = true;
      s.stop();
    };
  }, [props.code, round]);
  useEffect(() => () => void audio.current?.close().catch(() => undefined), []);

  const next = useEffectEvent((from: Step) => {
    seen.current = false;
    setStep(STEPS[STEPS.indexOf(from) + 1] ?? "end");
  });
  useEffect(() => {
    if (step === "admit" && here) next("admit");
    if (step === "board" && boardOpen) next("board");
    if (step === "mute") {
      if (!micOn) seen.current = true;
      else if (seen.current) next("mute");
    }
    if (step === "hand") {
      if (handUp) seen.current = true;
      else if (seen.current) next("hand");
    }
  }, [step, here, boardOpen, micOn, handUp]);
  useEffect(() => {
    if (step !== "hand") return;
    const t = setTimeout(() => student.current?.raiseHand(), 1500);
    return () => clearTimeout(t);
  }, [step]);

  async function speak() {
    const mic = props.mic();
    if (!mic) return;
    try {
      // Made on a press, or the browser keeps it silent.
      const ctx = (audio.current ??= new AudioContext());
      await ctx.resume();
      setSound("speak");
      const heard = await listen(mic, ctx, SPEAK_MS);
      if (heard.loudest < SILENCE) return setSound("silent");
      setSound("back");
      await student.current?.say(heard.sound, ctx);
      setSound("heard");
    } catch {
      setSound("failed");
      reportFailure("practice_call");
    }
  }

  const words: Record<Step, [string, React.ReactNode]> = {
    admit: ["Let the student in", "A practice student asks to join. Press Admit."],
    sound: ["Check your sound", SOUND[micOn ? sound : "ready"]],
    mute: ["Mute and unmute", "Press Mute, then press it again."],
    board: [
      "Open the whiteboard",
      <>
        {/* On a narrow screen the button is inside the menu. */}
        <span className="md:hidden">Press More, then Whiteboard.</span>
        <span className="max-md:hidden">Press Whiteboard and draw something.</span>
      </>,
    ],
    hand: ["Answer a raised hand", "The student raises a hand. Press Let them talk."],
    end: ["You are ready", "Press Leave to finish."],
  };
  if (step === "sound" && !micOn) words.sound[1] = "Your microphone is off. Press Unmute first.";
  const lost = absent && step === "admit";
  if (lost) words.admit[1] = "The student is not in the call.";
  const plain = "h-11 rounded-md px-3 font-medium text-[#8ab4f8] hover:bg-white/10";
  const filled = "h-11 rounded-md bg-accent px-4 font-medium text-on-accent";
  const at = STEPS.indexOf(step);
  const canSkip =
    step !== "admit" && !(step === "sound" && ["speak", "back", "heard"].includes(sound));
  return (
    <section
      aria-label="Practice"
      className="mx-3 mb-1 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-[#2d2f33] px-4 py-2 sm:mx-auto"
    >
      <div role="status" className="min-w-0 flex-1 sm:min-w-80">
        <p className="flex items-baseline gap-2 font-semibold">
          {step === "end" ? (
            <CallIcon name="check" size={18} />
          ) : (
            <span className="text-sm font-medium whitespace-nowrap text-[#bdc1c6]">
              {at + 1} of {STEPS.length - 1}
            </span>
          )}
          {words[step][0]}
        </p>
        <p className="text-[0.9375rem] text-[#dadce0]">{words[step][1]}</p>
      </div>
      {step === "end" ? null : (
        <div className="flex gap-1">
          {step === "sound" && micOn && sound !== "speak" && sound !== "back" ? (
            <>
              {sound === "heard" ? (
                <button type="button" onClick={() => next("sound")} className={filled}>
                  Yes
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void speak()}
                className={sound === "heard" ? plain : filled}
              >
                {sound === "ready" ? "Speak" : "Try again"}
              </button>
            </>
          ) : null}
          {lost ? (
            <button
              type="button"
              onClick={() => {
                setAbsent(false);
                setRound((r) => r + 1);
              }}
              className={filled}
            >
              Ask again
            </button>
          ) : null}
          {canSkip ? (
            <button type="button" onClick={() => next(step)} className={plain}>
              Skip
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

const SOUND: Record<Sound, string> = {
  ready: "Say a sentence. The student repeats it.",
  speak: "Speak now",
  back: "Listen",
  heard: "Did you hear yourself?",
  silent: "We heard nothing. Check your microphone.",
  failed: "That did not work. Try again.",
};
