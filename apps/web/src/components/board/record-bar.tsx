"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { recordingFileName, saveFile } from "@/lib/recording-file";
import type { BoardRecorder } from "./tools/record";
import type { WhiteboardHandle } from "./types";

/** While a lesson is filmed: how long it is, and the way to stop. The file is saved at the end. */
export function RecordBar({
  board,
  title,
  onDone,
}: {
  board: WhiteboardHandle;
  title: string;
  onDone: (said: string) => void;
}) {
  const [voice, setVoice] = useState<boolean | null>(null);
  const [seconds, setSeconds] = useState(0);
  const film = useRef<BoardRecorder | null>(null);
  const begun = useRef(0);

  useEffect(() => {
    let left = false;
    void import("./tools/record")
      .then((m) => m.recordBoard(board))
      .then(
        (r) => {
          if (left) return void r.stop();
          film.current = r;
          begun.current = Date.now();
          setVoice(r.voice);
        },
        () => onDone("This browser could not start the video."),
      );
    const t = setInterval(() => {
      if (begun.current) setSeconds(Math.floor((Date.now() - begun.current) / 1000));
    }, 500);
    const leaving = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", leaving);
    return () => {
      left = true;
      clearInterval(t);
      window.removeEventListener("beforeunload", leaving);
      void film.current?.stop();
    };
    // Starts once, for the board that is open now.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function stop() {
    const r = film.current;
    if (!r) return;
    film.current = null;
    const { blob, ext } = await r.stop();
    saveFile(blob, recordingFileName(title, new Date(begun.current), ext));
    onDone("The video is in your downloads.");
  }
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div className="flex items-center gap-3 border-b border-border-subtle bg-danger-subtle px-4 py-1.5">
      <span className="size-3 shrink-0 rounded-full bg-danger" />
      <p role="status" className="mr-auto">
        {voice === null
          ? "Starting…"
          : voice
            ? "Recording the board and your voice"
            : "Recording the board without sound"}
      </p>
      <span className="tabular-nums">{clock}</span>
      <Button onClick={() => void stop()} disabled={voice === null}>
        Stop and save
      </Button>
    </div>
  );
}
