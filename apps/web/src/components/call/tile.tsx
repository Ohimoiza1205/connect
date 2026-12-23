"use client";
import { ConnectionQuality, Track, type Participant } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { CallIcon } from "./icons";
import { initials } from "./layout";
import { PAIRS } from "@/lib/person-colour";

/** The person's own colour, signed into their pass by the server so it matches the app. */
function toneOf(p: Participant): number {
  const n = Number(p.attributes.tone);
  return Number.isInteger(n) && n >= 0 && n < PAIRS ? n : 0;
}

export function CallAvatar({ participant, size }: { participant: Participant; size: number }) {
  const tone = toneOf(participant);
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: `var(--pair-${tone}-bg)`,
        color: `var(--pair-${tone}-fg)`,
      }}
    >
      {initials(participant.name ?? "?")}
    </span>
  );
}

/** One person: their video, or their initials when the camera is off. */
export function Tile({
  participant,
  hand,
  small = false,
}: {
  participant: Participant;
  hand: boolean;
  small?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // A phone held upright in a wide tile (or the reverse) is shown whole, so no face is cut off.
  const [whole, setWhole] = useState(false);
  const pub = participant.getTrackPublication(Track.Source.Camera);
  const track = pub?.track && !pub.isMuted ? pub.track : null;
  const micPub = participant.getTrackPublication(Track.Source.Microphone);
  const muted = !micPub || micPub.isMuted;
  const name = participant.isLocal ? "You" : (participant.name ?? "Guest");
  const poor = participant.connectionQuality === ConnectionQuality.Poor;

  useEffect(() => {
    const el = videoRef.current;
    const frame = box.current;
    if (!track || !el || !frame) return;
    track.attach(el);
    const fit = () => {
      if (!el.videoWidth || !frame.clientHeight) return;
      const video = el.videoWidth / el.videoHeight;
      const tile = frame.clientWidth / frame.clientHeight;
      setWhole(video < 1 !== tile < 1 && Math.max(video / tile, tile / video) > 1.5);
    };
    el.addEventListener("loadedmetadata", fit);
    el.addEventListener("resize", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(frame);
    return () => {
      watch.disconnect();
      el.removeEventListener("loadedmetadata", fit);
      el.removeEventListener("resize", fit);
      track.detach(el);
    };
  }, [track]);

  return (
    <div
      ref={box}
      className="relative size-full min-h-0 overflow-hidden rounded-lg bg-[#303338]"
      data-testid="tile"
    >
      {track ? (
        <video
          ref={videoRef}
          className={`size-full ${whole ? "object-contain" : "object-cover"} ${participant.isLocal ? "-scale-x-100" : ""}`}
          muted
          playsInline
        />
      ) : (
        <div className="grid size-full place-items-center">
          <CallAvatar participant={participant} size={small ? 40 : 88} />
        </div>
      )}
      {participant.isSpeaking ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-lg ring-3 ring-[#8ab4f8] ring-inset"
        />
      ) : null}
      {hand ? (
        <span className="absolute top-2 left-2 grid place-items-center rounded-md bg-[#fbbc04] p-1.5 text-[#202124]">
          <CallIcon name="hand" size={small ? 14 : 20} />
          <span className="sr-only">Hand raised</span>
        </span>
      ) : null}
      <span
        className={`absolute flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-md bg-black/60 font-medium text-white ${small ? "bottom-1 left-1 px-1.5 py-0.5 text-xs" : "bottom-2 left-2 px-2.5 py-1 text-sm"}`}
      >
        {muted ? (
          <span className="shrink-0 text-[#f28b82]">
            <CallIcon name="micOff" size={small ? 12 : 16} />
            <span className="sr-only">Muted</span>
          </span>
        ) : null}
        <span className="truncate">{name}</span>
        {poor && !small ? <span className="text-[#fdd663]"> (weak connection)</span> : null}
      </span>
    </div>
  );
}
