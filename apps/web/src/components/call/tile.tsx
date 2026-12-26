"use client";
import { ConnectionQuality, LocalVideoTrack, Track, type Participant } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { PersonPhoto } from "@/components/app/person-photo";
import { sideOf } from "./camera";
import { CallIcon } from "./icons";
import { fitVideo } from "./fit-video";
import { initials } from "./layout";
import { PAIRS } from "@/lib/person-colour";

/** The person's own colour, signed into their pass by the server so it matches the app. */
function toneOf(p: Participant): number {
  const n = Number(p.attributes.tone);
  return Number.isInteger(n) && n >= 0 && n < PAIRS ? n : 0;
}

export function CallAvatar({ participant, size }: { participant: Participant; size: string }) {
  const tone = toneOf(participant);
  return (
    <span
      aria-hidden="true"
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: `calc(${size} * 0.38)`,
        background: `var(--pair-${tone}-bg)`,
        color: `var(--pair-${tone}-fg)`,
      }}
    >
      {initials(participant.name ?? "?")}
      <PersonPhoto id={participant.identity} />
    </span>
  );
}

/** One person: their video, or their initials when the camera is off. */
export function Tile({
  participant,
  hand,
  small = false,
  onTurn,
}: {
  participant: Participant;
  hand: boolean;
  small?: boolean;
  /** On your own picture, on a phone or tablet: the camera on the other side. */
  onTurn?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The part of the tile that the picture takes, so that no face is cut off. */
  const [part, setPart] = useState({ width: 1, height: 1 });
  const pub = participant.getTrackPublication(Track.Source.Camera);
  const track = pub?.track && !pub.isMuted ? pub.track : null;
  const micPub = participant.getTrackPublication(Track.Source.Microphone);
  const muted = !micPub || micPub.isMuted;
  const name = participant.isLocal ? "You" : (participant.name ?? "Guest");
  // The camera on the back of a phone shows the world, which must not be mirrored.
  const mirrored =
    participant.isLocal && !(track instanceof LocalVideoTrack && sideOf(track) === "environment");
  const poor = participant.connectionQuality === ConnectionQuality.Poor;

  useEffect(() => {
    const el = videoRef.current;
    const frame = box.current;
    if (!track || !el || !frame) return;
    track.attach(el);
    const fit = () => {
      if (!el.videoWidth || !frame.clientHeight) return;
      const next = fitVideo(el.videoWidth / el.videoHeight, frame.clientWidth / frame.clientHeight);
      setPart((p) => (p.width === next.width && p.height === next.height ? p : next));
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
      className={`relative size-full min-h-0 overflow-hidden rounded-lg ${track && part.width * part.height < 0.99 ? "bg-[#0a0d12]" : "bg-[#262d3a]"}`}
      data-testid="tile"
    >
      {track ? (
        <div className="grid size-full place-items-center">
          <video
            ref={videoRef}
            // Heads are near the top, so what has to go goes mostly from the bottom.
            className={`object-cover object-[50%_20%] ${mirrored ? "-scale-x-100" : ""}`}
            style={{ width: `${part.width * 100}%`, height: `${part.height * 100}%` }}
            muted
            playsInline
          />
        </div>
      ) : (
        <div className="grid size-full place-items-center" style={{ containerType: "size" }}>
          <CallAvatar participant={participant} size="clamp(2.25rem, 40cqmin, 10rem)" />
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
      {onTurn && track ? (
        <button
          type="button"
          aria-label="Turn camera around"
          onClick={onTurn}
          className={`absolute grid size-11 place-items-center rounded-full text-white ${small ? "top-0 right-0" : "top-2 right-2"}`}
        >
          <span className="grid size-9 place-items-center rounded-full bg-black/60">
            <CallIcon name="turn" size={20} />
          </span>
        </button>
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
