"use client";
import { useEffect, useEffectEvent, useState } from "react";
import type { TimerView } from "@/server/activities/rules";
import { CallIcon } from "./icons";
import { timeLeft } from "./layout";

/** Two soft notes, made here: there is no file to load and nothing to fail. */
function chime() {
  try {
    const audio = new AudioContext();
    [660, 880].forEach((hz, i) => {
      const at = audio.currentTime + i * 0.22;
      const tone = audio.createOscillator();
      const loud = audio.createGain();
      tone.frequency.value = hz;
      loud.gain.setValueAtTime(0, at);
      loud.gain.linearRampToValueAtTime(0.18, at + 0.03);
      loud.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
      tone.connect(loud).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.65);
    });
    setTimeout(() => void audio.close(), 1500);
  } catch {
    // The words on the screen say it too.
  }
}

/** The time that is left, for everyone. `ahead`: how far this computer's clock is ahead. */
export function Countdown({
  timer,
  ahead,
  onOver,
}: {
  timer: TimerView;
  ahead: number;
  onOver: () => void;
}) {
  const end = Date.parse(timer.endsAt) + ahead;
  const [now, setNow] = useState(() => Date.now());
  const [gone, setGone] = useState(false);
  const over = useEffectEvent(() => {
    chime();
    onOver();
  });
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 250);
    const left = end - Date.now();
    const ring = left > 0 ? setTimeout(() => over(), left) : undefined;
    const leave = setTimeout(() => setGone(true), Math.max(0, left) + 8000);
    return () => {
      clearInterval(tick);
      clearTimeout(ring);
      clearTimeout(leave);
    };
  }, [end]);
  if (gone) return null;
  const left = end - now;
  return (
    <p
      role="timer"
      className={`mb-2 flex items-center gap-2 self-center rounded-md px-3 py-1 text-lg font-semibold tabular-nums ${left <= 0 ? "bg-[#fde293] text-[#202124]" : left < 10_500 ? "bg-[#5c4a1c] text-[#fde293]" : "bg-[#2d2f33]"}`}
    >
      <CallIcon name="timer" size={20} />
      {left > 0 ? timeLeft(new Date(end + 999).toISOString(), now) : "Time is up"}
    </p>
  );
}
