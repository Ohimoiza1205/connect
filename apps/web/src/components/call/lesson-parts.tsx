"use client";
import { CallIcon } from "./icons";

/** What is said about a recording in a call: a video of it, or a lesson kept for a replay (D-096). */
export type Kept = {
  by: string;
  kind: "local" | "lesson";
  voiceId?: string | null;
  paused?: boolean;
};

const LINK = "h-9 rounded-md px-2 text-[#8ab4f8] hover:bg-white/10";

/** Always in view while something is kept, with the one thing each person can do about it. */
export function KeptLabel({
  kept,
  mine,
  away,
  above,
  onStop,
  onPause,
  onVoice,
  onMark,
}: {
  kept: Kept;
  /** This browser makes the recording. */
  mine: boolean;
  /** In a breakout room, where a lesson is not kept. */
  away: boolean;
  /** A whiteboard or a shared screen has its own heading: the label goes above it, not on it. */
  above: boolean;
  onStop: (() => void) | null;
  /** For whoever keeps the lesson. */
  onPause: ((on: boolean) => void) | null;
  onVoice: ((on: boolean) => void) | null;
  onMark: (() => void) | null;
}) {
  const lesson = kept.kind === "lesson";
  const paused = lesson && (away || Boolean(kept.paused));
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 rounded-md px-3 py-1 text-sm font-medium ${above ? "mb-2 self-start bg-[#222936]" : "absolute top-2 left-2 z-10 max-w-[calc(100%-1rem)] bg-black/70"}`}
      data-testid="recording-indicator"
    >
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${paused ? "border-2 border-[#b6bfcd]" : "bg-[#ea4335]"}`}
      />
      {lesson ? (paused ? "Lesson replay paused" : "Lesson replay on") : "Recording"}
      <span className="sr-only">
        : {kept.by} is {lesson ? "keeping this lesson" : "recording this meeting"}
      </span>
      {lesson && kept.voiceId && !mine && !paused ? (
        <span className="text-[#dadce0]">Your voice is kept</span>
      ) : null}
      {onMark && !paused ? (
        <button type="button" onClick={onMark} className={LINK}>
          Mark this moment
        </button>
      ) : null}
      {/* A yes can be taken back at any time, also in a pause. */}
      {onVoice && (kept.voiceId || !paused) ? (
        <button type="button" onClick={() => onVoice(!kept.voiceId)} className={LINK}>
          {kept.voiceId ? "Remove my voice" : "Keep my voice"}
        </button>
      ) : null}
      {onPause && !away ? (
        <button type="button" onClick={() => onPause(!kept.paused)} className={LINK}>
          {kept.paused ? "Resume" : "Pause"}
        </button>
      ) : null}
      {onStop ? (
        <button type="button" onClick={onStop} className={`-mr-2 ${LINK}`}>
          {lesson ? "Stop" : "Stop recording"}
        </button>
      ) : null}
    </div>
  );
}

/** Before anything else in the call: what is kept, and the choice about it. */
export function KeptNotice({
  kept,
  mayKeepVoice,
  onVoice,
  onLeave,
  onClose,
}: {
  kept: Kept;
  mayKeepVoice: boolean;
  onVoice: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const lesson = kept.kind === "lesson";
  const quiet = "h-11 rounded-md px-3 font-medium text-[#8ab4f8] hover:bg-white/10";
  return (
    <div
      role="alertdialog"
      aria-labelledby="rec-notice-title"
      aria-describedby="rec-notice-text"
      className="absolute top-12 left-1/2 z-20 w-[calc(100%-1rem)] max-w-md -translate-x-1/2 rounded-xl border border-[#3a4352] bg-[#222936] p-5 shadow-lg"
    >
      <h2 id="rec-notice-title" className="flex items-center gap-2 text-lg font-semibold">
        <CallIcon name="rec" size={20} />
        {lesson ? "This lesson is being kept" : "This meeting is being recorded"}
      </h2>
      <p id="rec-notice-text" className="mt-2 text-[#dadce0]">
        {lesson ? (
          <>
            {kept.by} keeps the whiteboard and their own voice, for the people of this lesson. Your
            voice is not kept{mayKeepVoice ? " unless you allow it" : ""}.
          </>
        ) : (
          <>
            {kept.by} is recording. The recording includes everyone&apos;s video, sound and shared
            screens. If you do not want to be recorded, you can leave.
          </>
        )}
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onLeave} className={quiet}>
          Leave meeting
        </button>
        {lesson && mayKeepVoice ? (
          <button type="button" onClick={onVoice} className={quiet}>
            Keep my voice
          </button>
        ) : null}
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="h-11 rounded-full bg-accent px-5 font-medium text-on-accent"
        >
          OK
        </button>
      </div>
    </div>
  );
}
