import {
  BOARD,
  CIRCLE_PATH,
  CROSS_PATHS,
  HATCH_PATHS,
  SLICE_CENTRES,
  SLICE_PATHS,
  type Slices,
  type Stroke,
} from "./drawing-model";
import type { Scene } from "./scenes";

const INK = {
  guest: { line: "#1e7f4f", fill: "#e6f4ec" },
  you: { line: "#1d5bd6", fill: "#dce7fb" },
};

/** Paints the drawing on a canvas and downloads it as a PNG. Nothing is uploaded. */
export async function savePicture(
  scene: Scene,
  slices: Slices,
  strokes: Stroke[],
): Promise<boolean> {
  const scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = BOARD.width * scale;
  canvas.height = BOARD.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  await document.fonts.load('30px "Connect Hand"').catch(() => undefined);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, BOARD.width, BOARD.height);
  ctx.lineCap = ctx.lineJoin = "round";

  slices.forEach((who, i) => {
    if (!who) return;
    const area = new Path2D(SLICE_PATHS[i]);
    ctx.save();
    ctx.fillStyle = INK[who].fill;
    ctx.fill(area);
    ctx.clip(area);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = INK[who].line;
    ctx.lineWidth = 2.2;
    ctx.stroke(new Path2D(HATCH_PATHS[i]));
    ctx.restore();
  });

  ctx.strokeStyle = "#14171c";
  ctx.lineWidth = 2.6;
  for (const d of [CIRCLE_PATH, ...CROSS_PATHS]) ctx.stroke(new Path2D(d));

  const hand = (size: number) => `${size}px "Connect Hand", sans-serif`;
  ctx.fillStyle = "#14171c";
  ctx.font = hand(28);
  ctx.fillText(scene.board, 62, 62);
  ctx.save();
  ctx.translate(446, 130);
  ctx.rotate((2.5 * Math.PI) / 180);
  ctx.translate(-446, -130);
  ctx.fillStyle = "#fff3bf";
  ctx.fillRect(372, 84, 148, 92);
  ctx.fillStyle = "#14171c";
  ctx.font = hand(18);
  scene.note.forEach((line, i) => ctx.fillText(line, 386, 122 + i * 27));
  ctx.restore();
  ctx.font = hand(21);
  ctx.textAlign = "center";
  scene.labels?.forEach((label, i) => {
    const c = SLICE_CENTRES[i]!;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.strokeText(label, c.x, c.y + 7);
    ctx.fillText(label, c.x, c.y + 7);
  });

  ctx.lineWidth = 3.4;
  for (const s of strokes) {
    ctx.strokeStyle = INK[s.by ?? "you"].line;
    ctx.stroke(new Path2D(s.d));
  }

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "my-connect-drawing.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
