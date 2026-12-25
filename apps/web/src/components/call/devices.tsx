"use client";
import { Room, type Room as CallRoom } from "livekit-client";
import { useEffect, useState } from "react";

type Kind = "audioinput" | "videoinput" | "audiooutput";
const KINDS: { kind: Kind; label: string }[] = [
  { kind: "audioinput", label: "Microphone" },
  { kind: "videoinput", label: "Camera" },
  { kind: "audiooutput", label: "Speaker" },
];

/** Changes the microphone, camera or speaker without leaving the call. */
export function CallDevices({ room }: { room: CallRoom }) {
  const [found, setFound] = useState<Record<Kind, MediaDeviceInfo[]> | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let over = false;
    const load = async () => {
      const [audioinput, videoinput, audiooutput] = await Promise.all(
        KINDS.map(({ kind }) => Room.getLocalDevices(kind, false).catch(() => [])),
      );
      if (!over)
        setFound({ audioinput, videoinput, audiooutput } as Record<Kind, MediaDeviceInfo[]>);
    };
    void load();
    navigator.mediaDevices?.addEventListener?.("devicechange", load);
    return () => {
      over = true;
      navigator.mediaDevices?.removeEventListener?.("devicechange", load);
    };
  }, []);
  return (
    <div className="mb-5 space-y-3">
      {KINDS.map(({ kind, label }) => {
        const list = (found?.[kind] ?? []).filter((d) => d.deviceId);
        // Phones and Safari choose the speaker themselves.
        if (list.length === 0) return null;
        const now = room.getActiveDevice(kind);
        return (
          <label key={kind} className="block">
            <span className="mb-1 block font-medium">{label}</span>
            <select
              defaultValue={list.some((d) => d.deviceId === now) ? now : list[0]!.deviceId}
              onChange={async (e) => {
                setFailed(null);
                const ok = await room.switchActiveDevice(kind, e.target.value).catch(() => false);
                if (!ok) setFailed(`This ${label.toLowerCase()} could not start.`);
              }}
              className="h-11 w-full rounded-md border border-[#667082] bg-[#0f1319] px-3"
            >
              {list.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `${label} ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      <p role="alert" className="text-[#fdd663] empty:hidden">
        {failed}
      </p>
    </div>
  );
}
