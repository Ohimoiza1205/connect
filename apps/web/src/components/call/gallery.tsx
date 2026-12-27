"use client";
import { Track, type Participant } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { GAP, bestFit } from "./stage-layout";
import { Tile } from "./tile";

/** How many people are shown at once. The rest are one tap away, in People. */
export const ROOM_FOR = { wide: 25, narrow: 8 };

/**
 * Everyone's video. Two people: the other one fills the screen and you are in the corner, as on
 * any phone call. More: equal tiles, as large as the space allows, you last.
 */
export function Gallery({
  remotes,
  local,
  hands,
  onMore,
  onTurn,
}: {
  /** Other people, in the order they should appear. */
  remotes: Participant[];
  local: Participant;
  hands: ReadonlySet<string>;
  onMore: () => void;
  onTurn?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, []);

  const tile = (p: Participant, small = false) => (
    <Tile
      participant={p}
      hand={hands.has(p.identity)}
      small={small}
      onTurn={p.isLocal ? onTurn : undefined}
    />
  );
  const narrow = size.width < 640;
  const cap = narrow ? ROOM_FOR.narrow : ROOM_FOR.wide;
  const people = [...remotes.slice(0, cap - 1), local];
  const more = remotes.length + 1 - people.length;
  const fit = bestFit(people.length, size.width, size.height);
  // Your own small picture has the shape of your camera, so it is not mostly grey.
  const own = local.getTrackPublication(Track.Source.Camera)?.dimensions;
  const upright = own ? own.height > own.width : false;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div ref={box} className="relative min-h-0 flex-1">
        {remotes.length === 0 ? (
          <div className="absolute inset-0">{tile(local)}</div>
        ) : remotes.length === 1 ? (
          <>
            <div className="absolute inset-0">{tile(remotes[0]!)}</div>
            <div
              className={`absolute right-3 bottom-3 rounded-lg shadow-[0_2px_12px_rgba(0,0,0,0.45)] ${upright ? (narrow ? "h-32 w-24" : "h-40 w-[7.5rem]") : narrow ? "h-18 w-32" : "h-[8.5rem] w-60 flat:h-20 flat:w-36"}`}
            >
              {tile(local, true)}
            </div>
          </>
        ) : fit.width > 0 ? (
          <div
            className="absolute inset-0 flex flex-wrap content-center justify-center"
            style={{ gap: GAP }}
          >
            {people.map((p) => (
              <div key={p.identity} style={{ width: fit.width, height: fit.height }}>
                {tile(p, fit.width < 200)}
              </div>
            ))}
          </div>
        ) : null}
      </div>
      {more > 0 ? (
        <button
          type="button"
          onClick={onMore}
          className="h-11 self-center rounded-md px-4 text-sm font-medium text-[#8ab4f8] hover:bg-white/10"
        >
          {more} more in the call
        </button>
      ) : null}
    </div>
  );
}
