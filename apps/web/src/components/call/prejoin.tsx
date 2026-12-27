"use client";
import {
  createLocalAudioTrack,
  createLocalVideoTrack,
  Room,
  type LocalAudioTrack,
  type LocalVideoTrack,
} from "livekit-client";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Avatar } from "@/components/app/avatar";
import { CopyButton } from "@/components/meetings/copy-button";
import { settingsPlace, whichBrowser } from "@/lib/media-help";
import {
  applyEffect,
  EFFECTS,
  effectsSupported,
  saveEffect,
  savedEffect,
  watchSlow,
  type EffectId,
} from "./effects";
import { cameraId, sideOf, turnAround, type Side } from "./camera";
import { Begins, type BeginsAt } from "./begins";
import { problemText } from "./device-problem";
import { cn } from "@/lib/cn";
import { firstName } from "@/lib/names";
import { CallIcon } from "./icons";

export interface JoinChoices {
  micOn: boolean;
  camOn: boolean;
  micId?: string;
  camId?: string;
  name: string;
  /** No video from others, chosen before the connection went or in another room. */
  soundOnly?: boolean;
}

type Devices = { mics: MediaDeviceInfo[]; cams: MediaDeviceInfo[] };

/**
 * Pre-join (F3 step 2): camera preview, microphone and camera switches, device pickers and, for
 * guests, a name. Permission problems are explained in words, and joining without devices works.
 */
export function PreJoin(props: {
  code: string;
  title: string;
  /** Nothing for a call between two people, whose name is the title. */
  hostName: string | null;
  when: BeginsAt | null;
  isGuest: boolean;
  defaultName: string;
  /** The account, for the colour shown while the camera is off. Guests have none. */
  userId: string | null;
  buttonLabel: string;
  busy: boolean;
  note?: string;
  /** Someone is recording (REC-03): people are told before they join. */
  recordingBy?: string | null;
  recordingKind?: "local" | "lesson";
  onJoin: (choices: JoinChoices) => void;
  /** Already in the call on another device: the whiteboard alone can come to this one. */
  boardHere?: string | null;
  /** The person asked to join and waits for the host. The preview stays, so they can check it. */
  waiting?: { text: string; onLeave: () => void } | null;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [devices, setDevices] = useState<Devices>({ mics: [], cams: [] });
  const [micId, setMicId] = useState<string>();
  const [camId, setCamId] = useState<string>();
  /** Which camera of a phone is on, and which one it was turned to. */
  const turnedTo = useRef<string | undefined>(undefined);
  const [side, setSide] = useState<Side>("user");
  const turnSoon = useRef(false);
  const [turning, setTurning] = useState(false);
  const [canTurn, setCanTurn] = useState(false);
  useEffect(() => setCanTurn(matchMedia("(pointer: coarse)").matches), []);
  /** Why a device did not start. Its switch then shows "off", because nobody would hear or see. */
  const [failed, setFailed] = useState<{ mic?: string; cam?: string }>({});
  const problem = problemText(failed);
  /** Goes up by one for "Try again", which starts both devices afresh. */
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState(props.defaultName);
  // A guest who comes back after a reload does not have to say who they are again.
  const isGuest = props.isGuest;
  useEffect(() => {
    if (!isGuest) return;
    const kept = keptName();
    if (kept) setName((now) => now || kept);
  }, [isGuest]);
  const [level, setLevel] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const waiting = props.waiting ?? null;
  const videoTrack = useRef<LocalVideoTrack | null>(null);
  const audioTrack = useRef<LocalAudioTrack | null>(null);
  /** The browser asks once for both. Asked one by one, it would ask twice. */
  const [asked] = useState(() => (typeof window === "undefined" ? null : askForBoth()));

  // A background can be chosen before anyone sees the room, not only once the call has begun.
  const [background, setBackground] = useState<EffectId>(() =>
    typeof window === "undefined" ? "none" : savedEffect(props.code).id,
  );
  const wanted = useRef(background);
  const [backgrounds, setBackgrounds] = useState(false);
  useEffect(() => setBackgrounds(effectsSupported()), []);
  const noBackground = useEffectEvent((why: string) => {
    wanted.current = "none";
    setBackground("none");
    saveEffect(props.code, "none", false);
    setFailed((f) => ({ ...f, cam: why }));
    setCamOn(false);
  });
  async function turn() {
    const track = videoTrack.current;
    if (turning) return;
    // Pressed before the camera has started: done as soon as it has.
    turnSoon.current = !track;
    if (!track) return;
    setTurning(true);
    if (await turnAround(track)) turnedTo.current = cameraId(track);
    setSide(sideOf(track));
    setTurning(false);
  }
  const turnNow = useEffectEvent(() => void turn());
  function chooseBackground(id: EffectId) {
    setBackground(id);
    saveEffect(props.code, id, savedEffect(props.code).everyCall);
  }
  useEffect(() => {
    if (wanted.current === background) return;
    wanted.current = background;
    const track = videoTrack.current;
    if (track) void applyEffect(track, background).catch(() => noBackground(NO_EFFECT));
  }, [background]);
  useEffect(() => {
    if (camOn && background !== "none") return watchSlow(() => noBackground(TOO_SLOW));
  }, [camOn, background]);

  // Camera preview follows the switch and the chosen device.
  useEffect(() => {
    let cancelled = false;
    async function start() {
      videoTrack.current?.stop();
      videoTrack.current = null;
      if (!camOn) {
        turnSoon.current = false;
        return;
      }
      try {
        const both = await asked;
        if (cancelled) return;
        if (attempt === 0 && both?.refused) throw both.refused;
        const track = await createLocalVideoTrack({
          deviceId: turnedTo.current ?? camId,
          resolution: { width: 1280, height: 720 },
        });
        if (cancelled) return track.stop();
        videoTrack.current = track;
        setSide(sideOf(track));
        if (wanted.current !== "none" && effectsSupported()) {
          try {
            await applyEffect(track, wanted.current);
          } catch {
            if (!cancelled) noBackground(NO_EFFECT);
            return track.stop();
          }
          if (cancelled) return track.stop();
        }
        if (videoRef.current) track.attach(videoRef.current);
        setFailed((f) => ({ ...f, cam: undefined }));
        if (turnSoon.current) turnNow();
      } catch (error) {
        if (cancelled) return;
        setFailed((f) => ({ ...f, cam: explain(error, "camera") }));
        setCamOn(false);
      }
    }
    void start();
    return () => {
      cancelled = true;
      videoTrack.current?.stop();
      videoTrack.current = null;
    };
  }, [camOn, camId, attempt, asked]);

  // Microphone level meter, so people can see that they will be heard.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let ctx: AudioContext | undefined;
    async function start() {
      setQuiet(false);
      if (!micOn) return setLevel(0);
      try {
        const both = await asked;
        if (cancelled) return;
        if (attempt === 0 && both?.refused) throw both.refused;
        const track = await createLocalAudioTrack({
          deviceId: micId,
          echoCancellation: true,
          noiseSuppression: true,
        });
        if (cancelled) return track.stop();
        audioTrack.current = track;
        setFailed((f) => ({ ...f, mic: undefined }));
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack])).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let heard = Date.now();
        const sound = ctx;
        timer = setInterval(() => {
          // Some browsers let a page listen only after the first press on it. Nothing measured is
          // not the same as nothing said.
          if (sound.state !== "running") {
            heard = Date.now();
            void sound.resume().catch(() => undefined);
          }
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length;
          if (avg > 2) heard = Date.now();
          setQuiet(Date.now() - heard > 6000);
          setLevel(Math.min(1, avg / 40));
        }, 150);
      } catch (error) {
        if (cancelled) return;
        setFailed((f) => ({ ...f, mic: explain(error, "microphone") }));
        setMicOn(false);
      }
    }
    void start();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      void ctx?.close();
      audioTrack.current?.stop();
      audioTrack.current = null;
    };
  }, [micOn, micId, attempt, asked]);

  useEffect(() => {
    async function load() {
      const [mics, cams] = await Promise.all([
        Room.getLocalDevices("audioinput", false).catch(() => []),
        Room.getLocalDevices("videoinput", false).catch(() => []),
      ]);
      setDevices({ mics, cams });
    }
    void load();
    navigator.mediaDevices?.addEventListener?.("devicechange", load);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", load);
  }, [failed, camOn, micOn]);

  // The browser is about to ask: said before, so that its question is no surprise.
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    let current = true;
    navigator.permissions
      ?.query({ name: "camera" as PermissionName })
      .then((p) => {
        if (current) setAsks(p.state === "prompt");
        p.onchange = () => {
          if (current) setAsks(p.state === "prompt");
        };
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  const nameOk = !props.isGuest || name.trim().length > 0;
  const [nameless, setNameless] = useState(false);
  const nameBox = useRef<HTMLInputElement>(null);

  const join = () => {
    if (!nameOk) {
      setNameless(true);
      nameBox.current?.focus();
      return;
    }
    if (props.isGuest) keepName(name.trim());
    if (!props.busy && nameOk) {
      const now = turnedTo.current ?? camId;
      props.onJoin({ micOn, camOn, micId, camId: now, name: name.trim() });
    }
  };
  const who = props.hostName ? firstName(props.hostName) : "the others";
  const blocked = /blocking|did not let/.test(problem ?? "");
  const preview = (
    <div key="picture" className="md:col-start-1 md:row-span-2 md:row-start-1 md:self-center">
      {asks && !problem ? (
        <p className="mb-3 text-text-2">
          Your {onPhone() ? "phone" : "browser"} may ask to use the camera and microphone. Choose
          Allow, so that {who} can see and hear you.
        </p>
      ) : null}
      <div className="mx-auto grid aspect-video place-items-center overflow-hidden rounded-xl bg-surface flat:h-[calc(100dvh-10.25rem)] flat:max-h-60 flat:max-w-full">
        {camOn ? (
          <video
            ref={videoRef}
            className={`size-full object-cover ${side === "user" ? "-scale-x-100" : ""}`}
            muted
            playsInline
            aria-label="Your camera preview"
          />
        ) : (
          <>
            {name.trim() ? (
              <Avatar id={props.userId ?? "guest"} name={name} size={112} />
            ) : (
              <span className="text-muted">
                <CallIcon name="camOff" size={56} />
              </span>
            )}
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DeviceToggle
          on={micOn}
          label={micOn ? "Turn off microphone" : "Turn on microphone"}
          text={micOn ? "Mic on" : "Mic off"}
          icon={micOn ? "mic" : "micOff"}
          onClick={() => setMicOn((v) => !v)}
        >
          {micOn ? <Level value={level} /> : null}
        </DeviceToggle>
        <DeviceToggle
          on={camOn}
          label={camOn ? "Turn off camera" : "Turn on camera"}
          text={camOn ? "Camera on" : "Camera off"}
          icon={camOn ? "cam" : "camOff"}
          onClick={() => setCamOn((v) => !v)}
        />
        {canTurn && camOn ? (
          <button
            type="button"
            aria-label="Turn camera around"
            aria-disabled={turning}
            onClick={() => void turn()}
            className="grid size-12 place-items-center rounded-lg border border-border-strong"
          >
            <CallIcon name="turn" />
          </button>
        ) : null}
        <details className="group ml-auto max-sm:w-full">
          <summary className="flex h-12 cursor-pointer list-none items-center rounded-md px-3 text-text-2 underline-offset-4 hover:underline max-sm:px-0 [&::-webkit-details-marker]:hidden">
            Change<span className="flat:sr-only">&nbsp;devices or background</span>
          </summary>
          <div className="grid gap-2 sm:absolute sm:z-10 sm:w-80 sm:rounded-xl sm:border sm:border-border sm:bg-raised sm:p-4 sm:shadow-[0_8px_28px_rgba(20,23,28,0.14)]">
            {backgrounds ? (
              <div>
                <label htmlFor="dev-background" className="mb-1 block text-sm font-medium">
                  Background
                </label>
                <select
                  id="dev-background"
                  value={background}
                  onChange={(e) => chooseBackground(e.target.value as EffectId)}
                  className="h-12 w-full rounded-lg border border-border-strong bg-raised px-3"
                >
                  {EFFECTS.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <DeviceSelect
              label="Microphone"
              value={micId}
              onChange={setMicId}
              devices={devices.mics}
            />
            <DeviceSelect
              label="Camera"
              value={camId}
              onChange={(id) => {
                turnedTo.current = undefined;
                setCamId(id);
              }}
              devices={devices.cams}
            />
          </div>
        </details>
      </div>
      {quiet && micOn && !problem ? (
        <p role="status" className="mt-2 text-text-2">
          No sound yet. Say something, or change the microphone.
        </p>
      ) : null}
    </div>
  );
  // A guest types a name first, so on a phone that stands above the picture.
  const form = (
    <div key="form" className="space-y-5 md:col-start-2">
      {problem ? (
        <div
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning-subtle px-4 py-3"
        >
          <p>
            {attempt > 0 && blocked ? "Still blocked. " : ""}
            {problem}
          </p>
          {unsupported() || noCalls() ? (
            <CopyButton
              text={typeof window === "undefined" ? "" : window.location.href}
              className="mt-3 h-11"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                if (failed.mic) setMicOn(true);
                if (failed.cam) setCamOn(true);
                setFailed({});
                setAttempt((n) => n + 1);
              }}
              className="mt-1 h-11 font-medium text-accent underline"
            >
              Try again
            </button>
          )}
        </div>
      ) : null}
      {props.recordingBy ? (
        <p role="alert" className="rounded-lg border border-danger bg-danger-subtle px-4 py-3">
          {props.recordingKind === "lesson" ? (
            <>
              <span className="font-semibold">This lesson is being kept.</span> {props.recordingBy}{" "}
              keeps the whiteboard and their own voice. Your voice is not kept unless you allow it.
            </>
          ) : (
            <>
              <span className="font-semibold">This meeting is being recorded</span> by{" "}
              {props.recordingBy}. If you join, you will be in the recording. You can leave at any
              time.
            </>
          )}
        </p>
      ) : null}
      {waiting ? (
        <>
          <p role="status" className="text-lg font-semibold">
            {waiting.text}
          </p>
          <button
            type="button"
            onClick={waiting.onLeave}
            className="h-13 w-full rounded-full border border-border-strong text-lg font-medium hover:bg-surface"
          >
            Leave
          </button>
        </>
      ) : (
        <form
          className="space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          {props.isGuest ? (
            <div className="space-y-1.5">
              <label htmlFor="guest-name" className="block font-medium">
                Your name
              </label>
              <input
                id="guest-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                ref={nameBox}
                aria-required="true"
                aria-invalid={(nameless && !nameOk) || undefined}
                aria-describedby={nameless && !nameOk ? "guest-name-e" : undefined}
                maxLength={60}
                autoComplete="name"
                className="h-13 w-full rounded-lg border border-border-strong bg-raised px-3.5 text-lg outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
              />
              {nameless && !nameOk ? (
                <p id="guest-name-e" role="alert" className="text-danger">
                  First type your name, so {who} {props.hostName ? "knows" : "know"} that it is you.
                </p>
              ) : null}
            </div>
          ) : null}
          <div
            className={cn(
              "space-y-2",
              !isGuest &&
                "max-md:sticky max-md:bottom-0 max-md:-mx-5 max-md:bg-bg max-md:px-5 max-md:pt-2 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
            )}
          >
            <button
              type="submit"
              disabled={props.busy || (problem !== null && noCalls())}
              className="h-13 w-full rounded-full bg-accent text-lg font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60"
            >
              {props.busy ? "Joining..." : props.buttonLabel}
            </button>
            {props.note ? <p className="text-text-2">{props.note}</p> : null}
            {props.boardHere ? (
              <Link
                href={props.boardHere}
                className="flex h-13 items-center justify-center rounded-full border border-border-strong text-lg font-medium hover:bg-surface"
              >
                Only the whiteboard
              </Link>
            ) : null}
          </div>
        </form>
      )}
    </div>
  );
  return (
    <div className="mx-auto grid w-full max-w-[62.5rem] gap-x-10 gap-y-5 px-5 py-6 md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[1fr_1fr] md:py-10 flat:gap-y-2 flat:py-3">
      {/* One heading, first in reading order: above the picture on a phone, beside it on a computer. */}
      <div className="md:col-start-2 md:self-end">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight wrap-anywhere flat:text-xl">
          {props.title}
        </h1>
        {props.hostName ? <p className="mt-1 text-text-2">With {props.hostName}</p> : null}
        {props.when ? (
          <p className="mt-1 text-text-2">
            <Begins at={props.when} />
          </p>
        ) : null}
      </div>
      {isGuest ? [form, preview] : [preview, form]}
    </div>
  );
}

/**
 * One question for the camera and the microphone together, and only when the browser would ask for
 * both. `refused` when the person said no: asking for each alone would be asking again.
 */
async function askForBoth(): Promise<{ refused?: unknown }> {
  if (unsupported() || noCalls()) return {};
  const state = (name: string) =>
    navigator.permissions
      ?.query({ name: name as PermissionName })
      .then((p) => p.state)
      .catch(() => null) ?? Promise.resolve(null);
  const [mic, cam] = await Promise.all([state("microphone"), state("camera")]);
  // Known already, or one of the two is settled: then each is asked for by itself.
  if (mic !== "prompt" || cam !== "prompt") return {};
  try {
    const got = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    got.getTracks().forEach((t) => t.stop());
    return {};
  } catch (error) {
    // No camera at all, for example, says nothing about the microphone.
    return error instanceof Error && error.name === "NotAllowedError" ? { refused: error } : {};
  }
}

const onPhone = () =>
  typeof navigator !== "undefined" && /Android|iPhone/.test(navigator.userAgent);

/** Some apps open links in a browser of their own that cannot use a camera or microphone. */
function unsupported(): boolean {
  return typeof navigator !== "undefined" && !navigator.mediaDevices?.getUserMedia;
}

/** Without WebRTC there is no call at all, so joining would only end in "disconnected". */
function noCalls(): boolean {
  return typeof window !== "undefined" && typeof window.RTCPeerConnection === "undefined";
}

/** Three bars that move with the voice: proof that the microphone works. */
function Level({ value }: { value: number }) {
  return (
    <span
      role="meter"
      aria-label="Microphone level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="flex h-5 items-center gap-[3px]"
    >
      {[0.6, 1, 0.75].map((k, i) => (
        <span
          key={i}
          className="w-1 rounded-full bg-success"
          style={{ height: `${Math.round(4 + 16 * Math.min(1, value * k * 1.4))}px` }}
        />
      ))}
    </span>
  );
}

function explain(error: unknown, what: "camera" | "microphone"): string {
  if (noCalls())
    return "This browser cannot make video calls. Copy the link and open it in Chrome, Edge, Firefox or Safari.";
  if (unsupported())
    return "This app cannot use your camera or microphone. Copy the link and open it in Chrome or Safari.";
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return `Your browser is blocking the ${what}. ${settingsPlace(whichBrowser(navigator.userAgent, navigator.maxTouchPoints))} to allow it, or join without it.`;
  }
  if (name === "NotFoundError") return `No ${what} was found. You can still join without it.`;
  if (name === "NotReadableError")
    return `Another app is using your ${what}. Close it and try again, or join without it.`;
  return `Your ${what} could not start. You can still join without it.`;
}

function DeviceToggle(props: {
  on: boolean;
  label: string;
  text: string;
  icon: "mic" | "micOff" | "cam" | "camOff";
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <span
      className={`flex h-12 items-center rounded-lg border ${props.on ? "border-border-strong" : "border-danger bg-danger-subtle text-danger"}`}
    >
      <button
        type="button"
        aria-label={`${props.text}. ${props.label}`}
        onClick={props.onClick}
        className="flex h-full items-center gap-2 rounded-lg px-3.5 font-medium"
      >
        <CallIcon name={props.icon} />
        <span aria-hidden="true">{props.text}</span>
      </button>
      {props.children ? <span className="pr-3.5">{props.children}</span> : null}
    </span>
  );
}

function DeviceSelect(props: {
  label: string;
  value?: string;
  onChange: (id: string) => void;
  devices: MediaDeviceInfo[];
}) {
  const id = `dev-${props.label.toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {props.label}
      </label>
      <select
        id={id}
        value={props.value ?? ""}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-12 w-full rounded-lg border border-border-strong bg-raised px-3"
      >
        <option value="">Default</option>
        {props.devices
          .filter((d) => d.deviceId && d.deviceId !== "default")
          .map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `${props.label} ${i + 1}`}
            </option>
          ))}
      </select>
    </div>
  );
}

const TOO_SLOW = "This device is too slow for a background. Turn the camera on to go without one.";
const NO_EFFECT =
  "The background could not start on this device. Turn the camera on to go without one.";

const NAME_KEY = "connect.guest-name";
function keptName(): string | null {
  try {
    return sessionStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
}
function keepName(name: string) {
  try {
    sessionStorage.setItem(NAME_KEY, name);
  } catch {
    // Storage is switched off: they type it again.
  }
}
