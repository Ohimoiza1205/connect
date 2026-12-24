"use client";
/**
 * A lesson as a video: the board as it is drawn, with the teacher's voice (D-087). Made in this
 * browser and saved on this device. Nothing is uploaded, and nobody else's voice or pointer is in it.
 */
import { pickMimeType } from "@/lib/recording-file";
import type { Paper } from "./live";
import { paintPaper } from "./paper";
import type { WhiteboardHandle } from "../types";

const FRAMES = 15;
/** Large enough to read, small enough to send. */
const LONG = 1600;

export type BoardRecorder = { voice: boolean; stop: () => Promise<{ blob: Blob; ext: string }> };

export const canRecordBoard = () =>
  typeof MediaRecorder !== "undefined" &&
  "captureStream" in HTMLCanvasElement.prototype &&
  pickMimeType((t) => MediaRecorder.isTypeSupported(t)) !== "";

export async function recordBoard(h: WhiteboardHandle): Promise<BoardRecorder> {
  const board = document.querySelector<HTMLElement>("[data-board-canvas]")!;
  // Without a microphone it is a film without sound, and the page says so.
  const mic = await navigator.mediaDevices
    ?.getUserMedia({ audio: true })
    .catch(() => null as MediaStream | null);
  const canvas = document.createElement("canvas");
  const { clientWidth: w, clientHeight: hgt } = board;
  const scale = Math.min(2, LONG / Math.max(w, hgt));
  // Some players only take even sizes. It stays the same when the window changes.
  canvas.width = 2 * Math.round((w * scale) / 2);
  canvas.height = 2 * Math.round((hgt * scale) / 2);
  const ctx = canvas.getContext("2d")!;
  let hand: { x: number; y: number } | null = null;
  const onMove = (e: PointerEvent) => {
    const r = board.getBoundingClientRect();
    hand = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const onLeave = () => (hand = null);
  board.addEventListener("pointermove", onMove, true);
  board.addEventListener("pointerleave", onLeave);

  const draw = () => {
    const v = h.api.getAppState();
    const paper: Paper = h.paper();
    const zoom = v.zoom.value;
    const now = Math.min(canvas.width / v.width, canvas.height / v.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    paintPaper(
      ctx,
      paper,
      { x: -v.scrollX, y: -v.scrollY, width: v.width / zoom, height: v.height / zoom },
      zoom * now,
    );
    // The drawing and the stroke that is being made. Not the frames around what is picked.
    for (const c of board.querySelectorAll<HTMLCanvasElement>(
      ".excalidraw canvas:not(.interactive)",
    ))
      if (c.width > 0 && c.height > 0) ctx.drawImage(c, 0, 0, v.width * now, v.height * now);
    if (hand) {
      ctx.fillStyle = "rgba(200, 48, 42, 0.75)";
      ctx.beginPath();
      ctx.arc(hand.x * v.width * now, hand.y * v.height * now, 6 * now, 0, 7);
      ctx.fill();
    }
  };
  draw();
  const timer = setInterval(draw, 1000 / FRAMES);
  const stream = new MediaStream([
    ...canvas.captureStream(FRAMES).getVideoTracks(),
    ...(mic?.getAudioTracks() ?? []),
  ]);
  const mimeType = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  rec.start(1000);
  return {
    voice: Boolean(mic),
    stop: () =>
      new Promise((done) => {
        rec.onstop = () => {
          clearInterval(timer);
          stream.getTracks().forEach((t) => t.stop());
          board.removeEventListener("pointermove", onMove, true);
          board.removeEventListener("pointerleave", onLeave);
          const type = rec.mimeType || mimeType;
          done({ blob: new Blob(chunks, { type }), ext: type.includes("mp4") ? "mp4" : "webm" });
        };
        rec.stop();
      }),
  };
}
