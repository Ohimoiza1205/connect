"use client";
import "./lesson.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { firstName } from "@/lib/names";
import { momentsOf } from "@/lib/replay/moments";
import { Playback, clockText, spokenTime } from "@/lib/replay/playback";
import { Timeline, pauses } from "@/lib/replay/timeline";
import { setOwnAssetPath } from "../board/asset-path";
import type { Drawing } from "./lesson-canvas";
import { Moments, type Mark, type Word } from "./moments";

const Canvas = dynamic(
  () => {
    setOwnAssetPath();
    return import("./lesson-canvas");
  },
  { ssr: false },
);

const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
const BARS = 120;
/** Someone who presses a line wants to hear what led to it. */
const BEFORE_MS = 1500;

export type Lesson = {
  id: string;
  title: string;
  when: string;
  teacher: string;
  durationMs: number;
  /** The voices, whoever kept the lesson first. */
  voices: string[];
  loud: string[];
  words: Word[];
  marks: Mark[];
  back: { href: string; label: string };
};

/** A lesson, to look at and listen to again: play it, or go straight to any moment of it. */
export function LessonPlayer({
  lesson,
  children,
}: {
  lesson: Lesson;
  /** What this person may do with the lesson. */
  children?: React.ReactNode;
}) {
  const { id, durationMs } = lesson;
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState(true);
  const [whole, setWhole] = useState(false);
  const [skip, setSkip] = useState(false);
  const [sideAsked, setSide] = useState<boolean | null>(null);
  const [marks, setMarks] = useState(lesson.marks);
  const [said, setSaid] = useState("");
  const [play] = useState(() => new Playback(durationMs));
  const drawing = useRef<Drawing | null>(null);
  const slider = useRef<HTMLInputElement>(null);
  const passed = useRef<HTMLDivElement>(null);
  const sounds = useRef<(HTMLAudioElement | null)[]>([]);
  const dragging = useRef<number | null>(null);
  const jumped = useRef(true);
  const how = useRef({ follow, whole, skip });
  useEffect(() => {
    how.current = { follow, whole, skip };
    jumped.current = true;
  }, [follow, whole, skip]);

  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/replays/${id}/board`, { signal: stop.signal })
      .then(async (res) => {
        if (!res.ok || !res.body) throw new Error(String(res.status));
        const text = new Response(res.body.pipeThrough(new DecompressionStream("gzip")));
        setTimeline(new Timeline((await text.json()) as unknown[]));
      })
      .catch(() => {
        if (!stop.signal.aborted) setFailed(true);
      });
    return () => stop.abort();
  }, [id, attempt]);

  useEffect(() => {
    play.setSounds(sounds.current.filter((s) => s !== null));
    return () => play.pause();
  }, [play]);

  const quiet = useMemo(
    () =>
      timeline
        ? pauses(
            lesson.loud,
            timeline.activity(Math.ceil(durationMs / 1000), durationMs),
            durationMs,
          )
        : [],
    [timeline, lesson.loud, durationMs],
  );
  const bars = useMemo(() => timeline?.activity(BARS, durationMs) ?? [], [timeline, durationMs]);

  const board = useMemo(
    () => (timeline ? momentsOf(timeline, durationMs) : []),
    [timeline, durationMs],
  );

  // Open from the start when there is something in it.
  const side = sideAsked ?? lesson.words.length + board.length + lesson.marks.length > 0;

  /** Everything on the screen follows one clock, once for each picture. */
  useEffect(() => {
    let frame = 0;
    let second = -1;
    const step = () => {
      frame = requestAnimationFrame(step);
      if (play.step()) setPlaying(false);
      if (play.playing && how.current.skip) {
        const t = play.time();
        const gap = quiet.find((p) => t >= p.from && t < p.to - 200);
        if (gap) play.seek(gap.to);
      }
      const t = dragging.current ?? play.time();
      drawing.current?.draw(t, { ...how.current, jump: jumped.current });
      jumped.current = dragging.current !== null;
      const share = `${(t / Math.max(1, durationMs)) * 100}%`;
      if (slider.current && dragging.current === null) slider.current.value = String(Math.round(t));
      if (passed.current) passed.current.style.width = share;
      const s = Math.floor(t / 250);
      if (s !== second) {
        second = s;
        setTime(t);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [play, durationMs, quiet]);

  const goTo = useCallback(
    (ms: number) => {
      play.seek(ms);
      jumped.current = true;
      setTime(play.time());
    },
    [play],
  );
  const toggle = useCallback(async () => {
    if (play.playing) {
      play.pause();
      return setPlaying(false);
    }
    setPlaying(true);
    const started = await play.play();
    if (started === "blocked") setPlaying(false);
    setSaid(
      {
        ok: "",
        blocked: "The sound did not start. Press Play again.",
        silent: "Some sound cannot be played in this browser.",
      }[started],
    );
  }, [play]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (at.closest("input:not([type=range]), textarea, select, dialog[open]")) return;
      if (e.key === " " && !at.closest("button, a, summary")) void toggle();
      else if (e.key === "ArrowLeft") goTo(play.time() - (e.shiftKey ? 1000 : 10_000));
      else if (e.key === "ArrowRight") goTo(play.time() + (e.shiftKey ? 1000 : 10_000));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, goTo, play]);

  const press = useCallback(
    (element: string) => {
      const t = timeline?.drawnAt.get(element);
      if (t === undefined) return;
      goTo(t - BEFORE_MS);
      if (!play.playing) void toggle();
    },
    [timeline, goTo, play, toggle],
  );

  const post = (body: object) =>
    fetch(`/api/replays/${id}/marks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
  async function addMark() {
    const res = await post({ action: "add", atMs: Math.round(play.time()), note: "" });
    if (!res?.ok) return setSaid("The mark was not saved. Try again.");
    const mark = (await res.json()) as Mark;
    setMarks((m) => [...m, mark].sort((a, b) => a.atMs - b.atMs));
    setSide(true);
    setSaid(`Marked at ${clockText(mark.atMs)}`);
  }

  const teacher = firstName(lesson.teacher);
  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="lesson-head flex min-h-14 items-center gap-2 border-b border-border-subtle py-1 pr-3 pl-1 sm:gap-3 sm:pr-4 sm:pl-2">
        <Link
          href={lesson.back.href}
          aria-label={`Back to ${lesson.back.label}`}
          title={`Back to ${lesson.back.label}`}
          className="grid size-11 shrink-0 place-items-center rounded-full text-text-2 hover:bg-surface hover:text-text"
        >
          <AppIcon name="chevronLeft" size={24} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold tracking-tight sm:text-lg">{lesson.title}</h1>
          <p className="truncate text-sm text-muted">{lesson.when}</p>
        </div>
        {children}
      </header>

      <div className="lesson-main flex min-h-0 flex-1 max-lg:flex-col">
        <div className="relative min-h-0 min-w-0 flex-1 bg-white">
          {timeline ? (
            <Canvas
              timeline={timeline}
              teacher={teacher}
              onReady={(d) => {
                drawing.current = d;
                jumped.current = true;
              }}
              onLook={() => setFollow(false)}
              onPress={press}
            />
          ) : (
            <div className="grid h-full place-items-center p-5 text-center text-[#39414e]">
              {failed ? (
                <div role="alert">
                  <p>The whiteboard did not load.</p>
                  <Button
                    className="mt-4"
                    onClick={() => {
                      setFailed(false);
                      setAttempt((n) => n + 1);
                    }}
                  >
                    Try again
                  </Button>
                </div>
              ) : (
                <p role="status">Loading</p>
              )}
            </div>
          )}
          {timeline && !follow ? (
            <Button
              size="md"
              className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 shadow-md"
              onClick={() => setFollow(true)}
            >
              Follow {teacher}
            </Button>
          ) : null}
        </div>
        {side ? (
          <Moments
            words={lesson.words}
            board={board}
            marks={marks}
            time={time}
            onGo={(t) => goTo(t)}
            onClose={() => setSide(false)}
            onNote={(mark, note) => {
              setMarks((m) => m.map((x) => (x.id === mark ? { ...x, note } : x)));
              void post({ action: "change", id: mark, note }).then((r) => {
                if (!r?.ok) setSaid("Your note was not saved. Try again.");
              });
            }}
            onRemove={(mark) => {
              const before = marks;
              setMarks((m) => m.filter((x) => x.id !== mark));
              void post({ action: "remove", id: mark }).then((r) => {
                if (r?.ok) return;
                setMarks(before);
                setSaid("The mark was not removed. Try again.");
              });
            }}
          />
        ) : null}
      </div>

      <div
        role="group"
        aria-label="Playback"
        className="border-t border-border-subtle px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-5"
      >
        <div className="relative h-11">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[1.375rem] flex h-5 items-end gap-px"
          >
            {bars.map((n, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-[1px] bg-border-strong/50"
                style={{ height: `${Math.round(n * 100)}%` }}
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[1.125rem] h-1 overflow-hidden rounded-full bg-border"
          >
            <div ref={passed} className="h-full w-0 bg-accent" />
          </div>
          {marks.map((m) => (
            <span
              key={m.id}
              aria-hidden="true"
              className="absolute bottom-[0.875rem] h-3 w-1 -translate-x-1/2 rounded-full bg-text"
              style={{ left: `${(m.atMs / Math.max(1, durationMs)) * 100}%` }}
            />
          ))}
          <input
            ref={slider}
            type="range"
            aria-label="Moment"
            aria-valuetext={spokenTime(time)}
            min={0}
            max={Math.max(1, Math.round(durationMs))}
            step={1}
            defaultValue={0}
            data-kept
            className="lesson-scrub absolute inset-x-0 bottom-0 h-10 w-full rounded-md"
            onPointerDown={(e) => {
              dragging.current = Number(e.currentTarget.value);
            }}
            onChange={(e) => {
              const t = Number(e.target.value);
              if (dragging.current === null) goTo(t);
              else dragging.current = t;
            }}
            onPointerUp={(e) => {
              dragging.current = null;
              goTo(Number(e.currentTarget.value));
            }}
            onPointerCancel={() => {
              dragging.current = null;
            }}
          />
        </div>
        <div className="lesson-controls flex flex-wrap items-center gap-x-1 gap-y-1 sm:gap-x-2">
          <Button
            className="size-12 rounded-full p-0"
            aria-label={playing ? "Pause" : "Play"}
            title={playing ? "Pause" : "Play"}
            onClick={() => void toggle()}
          >
            <AppIcon name={playing ? "pause" : "play"} size={24} />
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            aria-label="Back 10 s"
            onClick={() => goTo(play.time() - 10_000)}
          >
            <AppIcon name="reply" size={20} />
            10 s
          </Button>
          <p className="mr-auto px-1 text-text-2 tabular-nums" data-testid="lesson-time">
            {clockText(time)} / {clockText(durationMs)}
          </p>
          <label className="flex h-11 items-center gap-2 text-text-2">
            <span className="max-sm:sr-only">Speed</span>
            <select
              value={rate}
              data-kept
              onChange={(e) => {
                const r = Number(e.target.value);
                setRate(r);
                play.setRate(r);
              }}
              className="h-11 rounded-md border border-border-strong bg-raised px-2 text-text"
            >
              {RATES.map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
          </label>
          {quiet.length > 0 ? (
            <Toggle on={skip} onChange={setSkip}>
              Skip pauses
            </Toggle>
          ) : null}
          <Toggle on={whole} onChange={setWhole}>
            Whole board
          </Toggle>
          <Button variant="ghost" className="px-2 sm:px-3" onClick={() => void addMark()}>
            Mark
          </Button>
          <Toggle on={side} onChange={setSide}>
            Moments
          </Toggle>
        </div>
        <p role="status" className="text-sm text-text-2 empty:hidden">
          {said}
        </p>
      </div>
      {lesson.voices.map((v, i) => (
        <audio
          key={v}
          ref={(el) => {
            sounds.current[i] = el;
          }}
          src={`/api/replays/${id}/voices/${v}`}
          preload={i === 0 ? "auto" : "metadata"}
        />
      ))}
    </div>
  );
}

function Toggle(props: { on: boolean; onChange: (on: boolean) => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={() => props.onChange(!props.on)}
      className="h-11 rounded-full px-2 font-medium text-text-2 hover:bg-surface hover:text-text sm:px-3 aria-pressed:bg-accent-subtle aria-pressed:text-accent"
    >
      {props.children}
    </button>
  );
}
