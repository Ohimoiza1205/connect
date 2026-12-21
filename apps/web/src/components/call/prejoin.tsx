"use client";
import {
  createLocalAudioTrack,
  createLocalVideoTrack,
  Room,
  type LocalAudioTrack,
  type LocalVideoTrack,
} from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { CallIcon } from "./icons";

export interface JoinChoices {
  micOn: boolean;
  camOn: boolean;
  micId?: string;
  camId?: string;
  name: string;
}

type Devices = { mics: MediaDeviceInfo[]; cams: MediaDeviceInfo[] };

/**
 * Pre-join (F3 step 2): camera preview, microphone and camera switches, device pickers and, for
 * guests, a name. Permission problems are explained in words, and joining without devices works.
 */
export function PreJoin(props: {
  title: string;
  hostName: string;
  isGuest: boolean;
  defaultName: string;
  buttonLabel: string;
  busy: boolean;
  note?: string;
  /** Someone is recording (REC-03): people are told before they join. */
  recordingBy?: string | null;
  onJoin: (choices: JoinChoices) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [devices, setDevices] = useState<Devices>({ mics: [], cams: [] });
  const [micId, setMicId] = useState<string>();
  const [camId, setCamId] = useState<string>();
  const [problem, setProblem] = useState<string | null>(null);
  const [name, setName] = useState(props.defaultName);
  const [level, setLevel] = useState(0);
  const videoTrack = useRef<LocalVideoTrack | null>(null);
  const audioTrack = useRef<LocalAudioTrack | null>(null);

  // Camera preview follows the switch and the chosen device.
  useEffect(() => {
    let cancelled = false;
    async function start() {
      videoTrack.current?.stop();
      videoTrack.current = null;
      if (!camOn) return;
      try {
        const track = await createLocalVideoTrack({
          deviceId: camId,
          resolution: { width: 1280, height: 720 },
        });
        if (cancelled) return track.stop();
        videoTrack.current = track;
        if (videoRef.current) track.attach(videoRef.current);
        setProblem(null);
      } catch (error) {
        if (!cancelled) setProblem(explain(error, "camera"));
      }
    }
    void start();
    return () => {
      cancelled = true;
      videoTrack.current?.stop();
      videoTrack.current = null;
    };
  }, [camOn, camId]);

  // Microphone level meter, so people can see that they will be heard.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let ctx: AudioContext | undefined;
    async function start() {
      if (!micOn) return setLevel(0);
      try {
        const track = await createLocalAudioTrack({
          deviceId: micId,
          echoCancellation: true,
          noiseSuppression: true,
        });
        if (cancelled) return track.stop();
        audioTrack.current = track;
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack])).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        timer = setInterval(() => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length;
          setLevel(Math.min(1, avg / 60));
        }, 150);
      } catch (error) {
        if (!cancelled) setProblem(explain(error, "microphone"));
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
  }, [micOn, micId]);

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
  }, [problem, camOn, micOn]);

  const nameOk = !props.isGuest || name.trim().length > 0;

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-center">
      <div>
        <div className="relative aspect-video overflow-hidden rounded-lg bg-[#202124]">
          {camOn ? (
            <video
              ref={videoRef}
              className="size-full -scale-x-100 object-cover"
              muted
              playsInline
              aria-label="Your camera preview"
            />
          ) : (
            <div className="grid size-full place-items-center text-sm text-[#bdc1c6]">
              Camera is off
            </div>
          )}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-3">
            <RoundToggle
              on={micOn}
              label={micOn ? "Turn off microphone" : "Turn on microphone"}
              icon={micOn ? "mic" : "micOff"}
              onClick={() => setMicOn((v) => !v)}
            />
            <RoundToggle
              on={camOn}
              label={camOn ? "Turn off camera" : "Turn on camera"}
              icon={camOn ? "cam" : "camOff"}
              onClick={() => setCamOn((v) => !v)}
            />
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <DeviceSelect
            label="Microphone"
            value={micId}
            onChange={setMicId}
            devices={devices.mics}
          />
          <DeviceSelect label="Camera" value={camId} onChange={setCamId} devices={devices.cams} />
        </div>
        {micOn ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-text-2">
            <span>Microphone level</span>
            <span
              className="h-2 w-32 overflow-hidden rounded-sm bg-border-subtle"
              role="meter"
              aria-label="Microphone level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(level * 100)}
            >
              <span
                className="block h-full bg-success"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </span>
          </div>
        ) : null}
      </div>
      <div className="space-y-4">
        <div>
          <p className="text-sm text-muted">Meeting with {props.hostName}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
        </div>
        {props.isGuest ? (
          <div className="space-y-1.5">
            <label htmlFor="guest-name" className="block text-sm font-medium">
              Your name
            </label>
            <input
              id="guest-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              autoComplete="name"
              className="h-11 w-full rounded-md border border-border-strong bg-raised px-3 outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
            />
          </div>
        ) : null}
        {problem ? (
          <p
            role="alert"
            className="rounded-md border border-warning/40 bg-warning-subtle px-3 py-2 text-sm"
          >
            {problem}
          </p>
        ) : null}
        {props.recordingBy ? (
          <p
            role="alert"
            className="rounded-md border border-danger bg-danger-subtle px-3 py-2 text-sm"
          >
            <span className="font-semibold">This meeting is being recorded</span> by{" "}
            {props.recordingBy}. If you join, you will be in the recording. You can leave at any
            time.
          </p>
        ) : null}
        {props.note ? <p className="text-sm text-text-2">{props.note}</p> : null}
        <button
          type="button"
          disabled={props.busy || !nameOk}
          onClick={() => props.onJoin({ micOn, camOn, micId, camId, name: name.trim() })}
          className="h-12 w-full rounded-md bg-accent font-medium text-on-accent hover:bg-accent-hover disabled:opacity-45"
        >
          {props.buttonLabel}
        </button>
      </div>
    </div>
  );
}

function explain(error: unknown, what: "camera" | "microphone"): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return `Your browser is blocking the ${what}. Click the camera icon in the address bar to allow it, or join without it.`;
  }
  if (name === "NotFoundError") return `No ${what} was found. You can still join without it.`;
  if (name === "NotReadableError")
    return `Another app is using your ${what}. Close it and try again, or join without it.`;
  return `Your ${what} could not start. You can still join without it.`;
}

function RoundToggle(props: {
  on: boolean;
  label: string;
  icon: "mic" | "micOff" | "cam" | "camOff";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={`grid size-12 place-items-center rounded-full border text-white ${props.on ? "border-white/50 bg-black/45" : "border-[#d93025] bg-[#d93025]"}`}
    >
      <CallIcon name={props.icon} />
    </button>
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
      <label htmlFor={id} className="sr-only">
        {props.label}
      </label>
      <select
        id={id}
        value={props.value ?? ""}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-10 w-full rounded-md border border-border-strong bg-raised px-2 text-sm"
      >
        <option value="">{props.label}: default</option>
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
