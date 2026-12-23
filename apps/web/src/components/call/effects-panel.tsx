"use client";
import type { Room } from "livekit-client";
import { CallDevices } from "./devices";
import { EFFECTS, effectsSupported, type EffectId } from "./effects";

export function EffectsPanel(props: {
  effect: EffectId;
  remember: boolean;
  error: string | null;
  cameraOn: boolean;
  noise: boolean;
  room: Room;
  onNoise: (on: boolean) => void;
  onChoose: (id: EffectId) => void;
  onRemember: (on: boolean) => void;
}) {
  const noiseBox = (
    <label className="mb-4 flex items-start gap-2">
      <input
        type="checkbox"
        checked={props.noise}
        onChange={(ev) => props.onNoise(ev.target.checked)}
        className="mt-0.5 size-5"
      />
      <span>
        Reduce background noise
        <span className="block text-sm text-[#9aa0a6]">
          Uses your browser&apos;s noise suppression. Turn it off for music.
        </span>
      </span>
    </label>
  );
  if (!effectsSupported()) {
    return (
      <div className="px-4 text-[0.9375rem] text-[#bdc1c6]">
        <CallDevices room={props.room} />
        {noiseBox}
        <p>This browser cannot run background effects. Chrome, Edge and recent Safari can.</p>
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-[0.9375rem]">
      <CallDevices room={props.room} />
      {noiseBox}
      {!props.cameraOn ? (
        <p className="mb-3 text-[#bdc1c6]">Turn on your camera to see the effect.</p>
      ) : null}
      {props.error ? (
        <p role="alert" className="mb-3 text-[#fdd663]">
          {props.error}
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Background">
        {EFFECTS.map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={props.effect === e.id}
            onClick={() => props.onChoose(e.id)}
            className={`flex flex-col gap-1 rounded-md p-1 text-sm ${props.effect === e.id ? "text-[#8ab4f8] ring-2 ring-[#8ab4f8]" : "text-[#bdc1c6] hover:bg-white/10"}`}
          >
            <span
              aria-hidden="true"
              className="block h-12 w-full rounded bg-[#3c4043] bg-cover bg-center"
              style={"image" in e ? { backgroundImage: `url(${e.image})` } : undefined}
            >
              {"image" in e ? null : (
                <span className="grid h-full place-items-center">
                  {e.id === "none" ? "Off" : "Blur"}
                </span>
              )}
            </span>
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-[#9aa0a6]">
        Effects run on your device. Your camera image is not sent anywhere extra.
      </p>
      <label className="mt-4 flex items-center gap-2">
        <input
          type="checkbox"
          checked={props.remember}
          onChange={(ev) => props.onRemember(ev.target.checked)}
          className="size-5"
        />
        Use this background in every call on this device
      </label>
    </div>
  );
}
