"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CallIcon, type IconName } from "@/components/call/icons";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { setSitePaused, useSitePaused } from "@/lib/site-motion";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { clipPoster, clipSrc, clips, type Clip } from "./media";

/*
 * The hero picture (D-042): a sample meeting with real people on video, drawn with the same
 * layout and colours as the app's call screen. It moves on its own (who is talking, someone
 * waiting in the lobby and being let in, a wave) and you can click a person to pin them, the
 * way speaker view works in the app. A Pause button stops all of it (WCAG 2.2.2), and with
 * reduced motion it starts paused on posters.
 */

const PEOPLE: Clip[] = [clips.host, clips.lena, clips.sam, clips.family, clips.ana];
const LATE = clips.teacher;
const CYCLE = 18_000;

function useInView<T extends Element>(ref: React.RefObject<T | null>) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

/** Muted looping clip that only plays while `playing` is true. */
export function PersonVideo({
  clip,
  playing,
  className,
}: {
  clip: Clip;
  playing: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing]);
  return (
    <video
      ref={ref}
      src={clipSrc(clip)}
      poster={clipPoster(clip)}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
      className={cn("block size-full object-cover", className)}
    />
  );
}

function Tile({
  clip,
  playing,
  speaking,
  muted,
  pinned,
  onPin,
  children,
  className,
}: {
  clip: Clip;
  playing: boolean;
  speaking?: boolean;
  muted?: boolean;
  pinned?: boolean;
  onPin?: () => void;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("group relative overflow-hidden rounded-lg bg-[#2d2f33]", className)}>
      <PersonVideo clip={clip} playing={playing} />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 rounded-lg ring-3 ring-[#8fb3ff] transition-opacity duration-300 ring-inset",
          speaking ? "opacity-100" : "opacity-0",
        )}
      />
      <span className="absolute bottom-2 left-2 flex h-6 items-center gap-1.5 rounded-md bg-black/55 px-2 text-xs text-white">
        {speaking ? (
          <span aria-hidden="true" className="flex h-3 items-end gap-0.5">
            <span className="speak-bar h-full w-0.5 rounded-full bg-[#8fb3ff]" />
            <span className="speak-bar h-full w-0.5 rounded-full bg-[#8fb3ff] [animation-delay:-300ms]" />
            <span className="speak-bar h-full w-0.5 rounded-full bg-[#8fb3ff] [animation-delay:-600ms]" />
          </span>
        ) : null}
        {clip.name}
      </span>
      {muted ? (
        <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-black/55 text-white">
          <CallIcon name="micOff" size={14} />
        </span>
      ) : null}
      {onPin ? (
        <button
          type="button"
          onClick={onPin}
          aria-pressed={pinned}
          className="absolute inset-0 rounded-lg outline-offset-[-3px]"
        >
          <span className="sr-only">
            {pinned ? `Unpin ${clip.name}` : `Pin ${clip.name} to the main view`}
          </span>
          <span
            aria-hidden="true"
            className="absolute top-2 left-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
          >
            {pinned ? "Unpin" : "Pin"}
          </span>
        </button>
      ) : null}
      {children}
    </div>
  );
}

function Control({ name, red }: { name: IconName; red?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid h-10 place-items-center rounded-full text-white sm:h-11",
        red ? "w-14 bg-[#ea4335]" : "w-10 bg-[#3c4043] sm:w-11",
      )}
    >
      <CallIcon name={name} size={20} />
    </span>
  );
}

export function LiveCall({ title = "Weekly planning" }: { title?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root);
  const reduced = usePrefersReducedMotion();
  const sitePaused = useSitePaused();
  const [userPlay, setUserPlay] = useState(false);
  // Reduced motion starts paused; pressing Play then plays this call anyway.
  const paused = sitePaused || (reduced && !userPlay);
  const running = inView && !paused;

  const [t, setT] = useState(0);
  const [pinned, setPinned] = useState<number | null>(null);

  // One clock drives the story; it stands still while paused or off screen.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      setT((v) => (v + (now - last)) % CYCLE);
      last = now;
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  const shownT = paused && t === 0 ? 5_000 : t;
  const speaker = Math.floor(shownT / 3_000) % PEOPLE.length;
  const lobby = shownT > 3_500 && shownT < 7_000;
  const admitting = shownT > 6_200 && shownT < 7_000;
  const joined = shownT >= 7_000 && shownT < 17_200;
  const wave = shownT > 9_000 && shownT < 11_500;

  const togglePin = useCallback((i: number) => setPinned((p) => (p === i ? null : i)), []);
  const everyone = joined ? [...PEOPLE, LATE] : PEOPLE;

  return (
    <div
      ref={root}
      className="shot-rise relative overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_30px_80px_-24px_rgba(16,24,40,0.35)]"
    >
      <div className="flex h-10 items-center gap-2 border-b border-black/[0.06] bg-[#f7f8fa] px-4">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#dcdfe4]" />
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#dcdfe4]" />
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#dcdfe4]" />
        <span className="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-white px-3 text-xs text-[#5f6672] ring-1 ring-black/[0.06]">
          <LogoMark className="size-3.5" />
          {title}
        </span>
        <button
          type="button"
          onClick={() => {
            if (paused) {
              setUserPlay(true);
              setSitePaused(false);
            } else {
              setUserPlay(false);
              setSitePaused(true);
            }
          }}
          className="rounded-md px-2 py-1 text-xs font-medium text-[#3d434d] hover:bg-black/5"
        >
          {paused ? "Play video" : "Pause video"}
        </button>
      </div>

      <div className="relative bg-[#1b1c1f] p-2.5 sm:p-3">
        <p className="sr-only">
          A sample Connect meeting with {everyone.map((c) => c.name).join(", ")}. Select a person to
          pin them to the main view.
        </p>
        {pinned !== null && everyone[pinned] ? (
          <div className="grid aspect-[16/9] grid-cols-[1fr_22%] gap-2.5">
            <Tile
              clip={everyone[pinned]}
              playing={running}
              speaking={speaker === pinned}
              pinned
              onPin={() => togglePin(pinned)}
            />
            <div className="grid auto-rows-fr gap-2.5">
              {everyone.map((c, i) =>
                i === pinned ? null : (
                  <Tile
                    key={c.id}
                    clip={c}
                    playing={running}
                    speaking={speaker === i}
                    onPin={() => togglePin(i)}
                  />
                ),
              )}
            </div>
          </div>
        ) : (
          <div className="grid aspect-[16/9] grid-cols-2 grid-rows-3 gap-2 sm:grid-cols-3 sm:grid-rows-2 sm:gap-2.5">
            {PEOPLE.map((c, i) => (
              <Tile
                key={c.id}
                clip={c}
                playing={running}
                speaking={speaker === i}
                muted={i === 3 || i === 4 ? speaker !== i : false}
                onPin={() => togglePin(i)}
              >
                {wave && i === 2 ? (
                  <span
                    aria-hidden="true"
                    className="connect-float absolute right-3 bottom-3 grid size-9 place-items-center rounded-full bg-white text-lg"
                  >
                    👋
                  </span>
                ) : null}
              </Tile>
            ))}
            <div className="relative overflow-hidden rounded-lg bg-[#232427]">
              {joined ? (
                <Tile
                  clip={LATE}
                  playing={running}
                  speaking={false}
                  onPin={() => togglePin(5)}
                  className="connect-pop-in size-full"
                />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-xs text-[#9aa0a6]">
                  Waiting for others
                </span>
              )}
            </div>
          </div>
        )}

        <div
          aria-hidden={!lobby}
          className={cn(
            "absolute top-5 left-1/2 flex w-[min(92%,26rem)] -translate-x-1/2 items-center gap-3 rounded-lg bg-white p-2.5 text-[#14171c] shadow-[0_10px_30px_rgba(0,0,0,0.35)] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:top-6",
            lobby ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- poster frame we serve ourselves */}
          <img
            src={clipPoster(LATE)}
            alt=""
            className="size-9 shrink-0 rounded-full object-cover object-[50%_30%]"
          />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block truncate font-semibold">{LATE.name} wants to join</span>
            <span className="block text-xs text-[#5f6672]">Waiting in the lobby</span>
          </span>
          <span className="hidden px-2 text-sm font-semibold text-[#1d5bd6] sm:block">Deny</span>
          <span
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-semibold text-white transition-colors",
              admitting ? "bg-[#1747a6]" : "bg-[#1d5bd6]",
            )}
          >
            Admit
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-2 sm:mt-3">
          <span className="hidden flex-1 text-sm text-[#bdc1c6] sm:block">kpw-qrsz-tna</span>
          <span className="mx-auto flex items-center gap-2 sm:mx-0">
            <Control name="mic" />
            <Control name="cam" />
            <span className="hidden sm:contents">
              <Control name="share" />
              <Control name="board" />
            </span>
            <Control name="hand" />
            <Control name="end" red />
          </span>
          <span className="hidden flex-1 justify-end gap-3 text-[#e8eaed] sm:flex">
            <CallIcon name="people" size={22} />
            <CallIcon name="chat" size={20} />
          </span>
        </div>
      </div>
    </div>
  );
}
