import { ANN_SCALE, type CallMessage } from "./layout";

/**
 * Annotations over a shared screen (SHARE-03). Strokes travel as call data messages, are drawn
 * on top of the shared image for everyone in the call, and are never stored: they disappear
 * when the share stops. Pure functions, so the rules are unit tested.
 */
export type Stroke = { owner: string; id: string; color: number; pts: number[]; done: boolean };
export type AnnState = { strokes: Stroke[]; allowAll: boolean };
export type Sender = { identity: string; role: string | undefined };

export const EMPTY_ANNOTATIONS: AnnState = { strokes: [], allowAll: false };
/** Oldest strokes are dropped beyond this, so a busy class cannot slow everyone down. */
export const MAX_STROKES = 400;
/** Coordinates kept per stroke (x and y each count). */
export const MAX_STROKE_COORDS = 4000;

/** The presenter and hosts can always annotate; others only when the presenter allows it. */
export function mayAnnotate(sender: Sender, presenter: string | null, allowAll: boolean): boolean {
  if (!presenter) return false;
  if (sender.identity === presenter || sender.role === "host") return true;
  return allowAll;
}

type AnnMessage = Extract<CallMessage, { t: "ann" | "ann-clear" | "ann-allow" }>;

export function applyAnnotation(
  state: AnnState,
  sender: Sender,
  presenter: string | null,
  msg: AnnMessage,
): AnnState {
  if (msg.t === "ann-allow") {
    return sender.identity === presenter ? { ...state, allowAll: msg.on } : state;
  }
  if (msg.t === "ann-clear") {
    if (msg.all) {
      const allowed = sender.identity === presenter || sender.role === "host";
      return allowed ? { ...state, strokes: [] } : state;
    }
    return { ...state, strokes: state.strokes.filter((s) => s.owner !== sender.identity) };
  }
  if (!mayAnnotate(sender, presenter, state.allowAll)) return state;
  const i = state.strokes.findIndex((s) => s.owner === sender.identity && s.id === msg.id);
  if (i >= 0) {
    const old = state.strokes[i]!;
    if (old.done) return state;
    const pts = old.pts.concat(msg.pts).slice(0, MAX_STROKE_COORDS);
    const strokes = state.strokes.slice();
    strokes[i] = { ...old, pts, done: msg.end };
    return { ...state, strokes };
  }
  const stroke: Stroke = {
    owner: sender.identity,
    id: msg.id,
    color: msg.c,
    pts: msg.pts.slice(0, MAX_STROKE_COORDS),
    done: msg.end,
  };
  return { ...state, strokes: [...state.strokes, stroke].slice(-MAX_STROKES) };
}

/** A pointer position inside a w by h box, as whole numbers from 0 to ANN_SCALE. */
export function scalePoint(x: number, y: number, w: number, h: number): [number, number] {
  const clamp = (n: number) => Math.min(ANN_SCALE, Math.max(0, Math.round(n)));
  if (w <= 0 || h <= 0) return [0, 0];
  return [clamp((x / w) * ANN_SCALE), clamp((y / h) * ANN_SCALE)];
}

/** Draws every stroke onto a canvas the size of the shared image. */
export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: readonly Stroke[],
  colors: readonly string[],
): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, w / 400);
  for (const s of strokes) {
    if (s.pts.length < 2) continue;
    ctx.strokeStyle = colors[s.color] ?? colors[0]!;
    ctx.beginPath();
    ctx.moveTo((s.pts[0]! / ANN_SCALE) * w, (s.pts[1]! / ANN_SCALE) * h);
    // A single point still shows as a dot.
    if (s.pts.length === 2)
      ctx.lineTo((s.pts[0]! / ANN_SCALE) * w + 0.1, (s.pts[1]! / ANN_SCALE) * h);
    for (let k = 2; k < s.pts.length; k += 2) {
      ctx.lineTo((s.pts[k]! / ANN_SCALE) * w, (s.pts[k + 1]! / ANN_SCALE) * h);
    }
    ctx.stroke();
  }
}
