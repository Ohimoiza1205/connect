"use client";
import { RoomEvent, Track, type Participant, type Room } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import {
  EMPTY_ANNOTATIONS,
  applyAnnotation,
  drawStrokes,
  mayAnnotate,
  scalePoint,
  type AnnState,
  type Sender,
} from "./annotations";
import { CallIcon } from "./icons";
import {
  ANN_COLORS,
  ANN_MAX_COORDS,
  encodeCallMessage,
  parseCallMessage,
  type CallMessage,
} from "./layout";

const COLOR_NAMES = ["Red", "Yellow", "Green", "Blue", "White"];

function senderOf(p: Participant): Sender {
  return { identity: p.identity, role: p.attributes.role };
}

/**
 * The shared screen on the stage (SHARE-01) with annotations on top (SHARE-03). Mounted once per
 * share, so annotations start empty for every new share and vanish when it stops.
 */
export function ShareStage(props: {
  room: Room;
  presenter: Participant;
  isHost: boolean;
  onStopOwn: () => void;
  onStopTheirs: (trackSid: string) => void;
  /** Drawing on the shared screen: it then needs the whole stage. */
  drawing: boolean;
  onDrawing: (on: boolean) => void;
}) {
  const { room, presenter } = props;
  const local = room.localParticipant;
  const mine = presenter.isLocal;
  const pub = presenter.getTrackPublication(Track.Source.ScreenShare);
  const track = pub?.track ?? null;
  const hasAudio = !!presenter.getTrackPublication(Track.Source.ScreenShareAudio);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(16 / 9);
  const [ann, setAnn] = useState<AnnState>(EMPTY_ANNOTATIONS);
  const annRef = useRef(ann);
  useEffect(() => {
    annRef.current = ann;
  }, [ann]);
  const { drawing, onDrawing: setDrawing } = props;
  const [color, setColor] = useState(0);
  const pending = useRef<{ id: string; pts: number[] } | null>(null);

  const send = (m: CallMessage) =>
    void local.publishData(encodeCallMessage(m), { reliable: true }).catch(() => undefined);
  const apply = (m: Extract<CallMessage, { t: "ann" | "ann-clear" | "ann-allow" }>) =>
    setAnn((s) => applyAnnotation(s, senderOf(local), presenter.identity, m));

  // Show the shared image, and follow its shape so drawings line up with it.
  useEffect(() => {
    const el = videoRef.current;
    if (!track || !el) return;
    track.attach(el);
    const shape = () => {
      if (el.videoWidth && el.videoHeight) setRatio(el.videoWidth / el.videoHeight);
    };
    el.addEventListener("loadedmetadata", shape);
    el.addEventListener("resize", shape);
    return () => {
      el.removeEventListener("loadedmetadata", shape);
      el.removeEventListener("resize", shape);
      track.detach(el);
    };
  }, [track]);

  // Annotations from others. The presenter repeats the drawing rule for people who join later.
  useEffect(() => {
    const onData = (payload: Uint8Array, participant?: Participant) => {
      const msg = parseCallMessage(payload);
      if (!participant || !msg) return;
      if (msg.t !== "ann" && msg.t !== "ann-clear" && msg.t !== "ann-allow") return;
      setAnn((s) => applyAnnotation(s, senderOf(participant), presenter.identity, msg));
    };
    const onJoin = () => {
      if (mine && annRef.current.allowAll)
        void local.publishData(encodeCallMessage({ t: "ann-allow", on: true }), {
          reliable: true,
        });
    };
    room.on(RoomEvent.DataReceived, onData).on(RoomEvent.ParticipantConnected, onJoin);
    return () => {
      room.off(RoomEvent.DataReceived, onData).off(RoomEvent.ParticipantConnected, onJoin);
    };
  }, [room, presenter.identity, mine, local]);

  // Redraw on every change and whenever the canvas changes size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paint = () => {
      const ctx = canvas.getContext("2d");
      if (ctx) drawStrokes(ctx, annRef.current.strokes, ANN_COLORS);
    };
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      paint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawStrokes(ctx, ann.strokes, ANN_COLORS);
  }, [ann.strokes]);

  // Send the stroke in pieces while drawing, so others see it appear as it is drawn.
  function flush(end: boolean) {
    const p = pending.current;
    if (!p) return;
    const pts = p.pts.splice(0, p.pts.length);
    if (pts.length === 0 && !end) return;
    const m = { t: "ann", id: p.id, c: color, pts, end } as const;
    apply(m);
    send(m);
    if (end) pending.current = null;
  }
  useEffect(() => {
    if (!drawing) return;
    const timer = setInterval(() => flush(false), 60);
    return () => clearInterval(timer);
    // flush reads refs and the current colour only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing, color]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return scalePoint(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  }

  const canDraw = mayAnnotate(senderOf(local), presenter.identity, ann.allowAll);
  const mayClearAll = mine || props.isHost;
  const name = presenter.name ?? "Someone";
  // You know what is on your own screen. A small picture shows that it is being sent.
  const small = mine && !drawing;

  return (
    <section
      aria-label="Shared screen"
      className={
        small
          ? "flex shrink-0 flex-row-reverse items-center gap-1 rounded-lg bg-[#1a202a] p-2"
          : "flex min-h-0 min-w-0 flex-1 flex-col gap-2"
      }
    >
      <div
        className={`flex min-w-0 flex-wrap items-center gap-2 rounded-lg bg-[#1a202a] px-3 py-1.5 text-[0.9375rem] ${small ? "flex-1" : ""}`}
      >
        <CallIcon name="share" size={18} />
        <p className="mr-auto font-medium">
          {mine ? "You are sharing your screen" : `${name} is presenting`}
          {hasAudio ? <span className="text-[#b6bfcd]"> with sound</span> : null}
        </p>
        {canDraw && !drawing ? (
          <button
            type="button"
            onClick={() => setDrawing(true)}
            className="flex h-11 items-center gap-1.5 rounded-md px-3 text-[#8ab4f8] hover:bg-white/10"
          >
            <CallIcon name="pen" size={16} />
            Annotate
          </button>
        ) : null}
        {mine ? (
          <button
            type="button"
            onClick={props.onStopOwn}
            className="h-11 rounded-md bg-[#d93025] px-4 font-medium text-white hover:bg-[#b3261e]"
          >
            Stop sharing
          </button>
        ) : props.isHost && pub ? (
          <button
            type="button"
            onClick={() => props.onStopTheirs(pub.trackSid)}
            className="h-11 rounded-full border border-[#5c2b29] px-4 text-[#f28b82] hover:bg-white/10"
          >
            Stop their share
          </button>
        ) : null}
      </div>
      {drawing && canDraw ? (
        <div
          role="toolbar"
          aria-label="Annotation tools"
          className="flex flex-wrap items-center gap-2 rounded-lg bg-[#1a202a] px-3 py-2 text-sm"
        >
          <div role="group" aria-label="Pen color" className="flex gap-1">
            {ANN_COLORS.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={COLOR_NAMES[i]}
                aria-pressed={color === i}
                onClick={() => setColor(i)}
                className={`size-7 rounded-full border-2 ${color === i ? "border-white" : "border-transparent"}`}
              >
                <span className="block size-full rounded-full" style={{ background: c }} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const m = { t: "ann-clear", all: false } as const;
              apply(m);
              send(m);
            }}
            className="rounded-md px-2 py-1 text-[#8ab4f8] hover:bg-white/10"
          >
            Clear mine
          </button>
          {mayClearAll ? (
            <button
              type="button"
              onClick={() => {
                const m = { t: "ann-clear", all: true } as const;
                apply(m);
                send(m);
              }}
              className="rounded-md px-2 py-1 text-[#8ab4f8] hover:bg-white/10"
            >
              Clear all
            </button>
          ) : null}
          {mine ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={ann.allowAll}
                onChange={(e) => {
                  const m = { t: "ann-allow", on: e.target.checked } as const;
                  apply(m);
                  send(m);
                }}
                className="size-4"
              />
              Let everyone annotate
            </label>
          ) : null}
          <button
            type="button"
            onClick={() => setDrawing(false)}
            className="ml-auto rounded-md px-2 py-1 hover:bg-white/10"
          >
            Done
          </button>
          <p className="w-full text-xs text-[#9aa0a6]">
            {mine
              ? "Drawings show for everyone in the call, on top of your shared screen. They do not appear on your own screen, and they are not saved."
              : "Drawings show for everyone in the call and are not saved."}
          </p>
        </div>
      ) : null}
      <div
        className={`grid place-items-center ${small ? "h-20 w-36 shrink-0" : "min-h-0 flex-1"}`}
        style={{ containerType: "size" }}
      >
        <div
          className="relative"
          style={{ aspectRatio: String(ratio), width: `min(100cqw, calc(100cqh * ${ratio}))` }}
        >
          {track ? (
            <video
              ref={videoRef}
              aria-label={mine ? "Your shared screen" : `${name}'s shared screen`}
              className="size-full rounded-lg bg-black object-fill"
              muted
              playsInline
            />
          ) : (
            <div className="grid size-full place-items-center rounded-lg bg-black text-sm text-[#b6bfcd]">
              Loading the shared screen...
            </div>
          )}
          <canvas
            ref={canvasRef}
            data-strokes={ann.strokes.length}
            aria-hidden="true"
            className={`absolute inset-0 size-full touch-none ${drawing && canDraw ? "cursor-crosshair" : "pointer-events-none"}`}
            onPointerDown={(e) => {
              if (!drawing || !canDraw) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              pending.current = { id: crypto.randomUUID().slice(0, 12), pts: point(e) };
              flush(false);
            }}
            onPointerMove={(e) => {
              const p = pending.current;
              if (!p) return;
              p.pts.push(...point(e));
              if (p.pts.length >= ANN_MAX_COORDS) flush(false);
            }}
            onPointerUp={() => flush(true)}
            onPointerCancel={() => flush(true)}
          />
        </div>
      </div>
    </section>
  );
}
