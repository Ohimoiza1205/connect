"use client";
import type { Participant } from "livekit-client";
import { createPortal } from "react-dom";
import { CallIcon } from "./icons";
import { Tile } from "./tile";

type Opener = {
  requestWindow(o: { width: number; height: number }): Promise<Window>;
};
const api = () =>
  (window as unknown as { documentPictureInPicture?: Opener }).documentPictureInPicture;

export const canFloat = () => typeof window !== "undefined" && Boolean(api());

/** A small window that stays on top of everything else, dressed like this page. */
export async function openFloating(): Promise<Window | null> {
  const small = await api()
    ?.requestWindow({ width: 360, height: 260 })
    .catch(() => null);
  if (!small) return null;
  for (const el of document.querySelectorAll('link[rel="stylesheet"], style'))
    small.document.head.append(small.document.importNode(el, true));
  small.document.documentElement.className = document.documentElement.className;
  small.document.documentElement.lang = "en";
  small.document.title = "Call";
  return small;
}

/** The call in small: whoever is speaking, and the buttons one needs in a hurry. */
export function FloatingCall({
  to,
  who,
  hand,
  micOn,
  camOn,
  onMic,
  onCam,
  onLeave,
}: {
  to: Window;
  who: Participant;
  hand: boolean;
  micOn: boolean;
  camOn: boolean;
  onMic: () => void;
  onCam: () => void;
  onLeave: () => void;
}) {
  const button = "grid size-11 place-items-center rounded-full";
  return createPortal(
    <div className="flex h-dvh flex-col gap-2 bg-[#0f1319] p-2 text-[#eef1f6]">
      <div className="min-h-0 flex-1">
        <Tile participant={who} hand={hand} />
      </div>
      <div className="flex shrink-0 justify-center gap-3">
        <button
          type="button"
          aria-label={micOn ? "Mute" : "Unmute"}
          onClick={onMic}
          className={`${button} ${micOn ? "bg-[#3c4043]" : "bg-[#5c2b29] text-[#f6aea9]"}`}
        >
          <CallIcon name={micOn ? "mic" : "micOff"} />
        </button>
        <button
          type="button"
          aria-label={camOn ? "Stop video" : "Start video"}
          onClick={onCam}
          className={`${button} ${camOn ? "bg-[#3c4043]" : "bg-[#5c2b29] text-[#f6aea9]"}`}
        >
          <CallIcon name={camOn ? "cam" : "camOff"} />
        </button>
        <button
          type="button"
          aria-label="Leave"
          onClick={onLeave}
          className={`${button} bg-[#d93025] text-white`}
        >
          <CallIcon name="end" />
        </button>
      </div>
    </div>,
    to.document.body,
  );
}
