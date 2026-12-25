export type CallMessage =
  | { t: "chat"; id: string; text: string }
  | { t: "hand"; up: boolean }
  /** A host puts this person's hand down (sent to that person only). */
  | { t: "lower" }
  /** The host opened or closed the whiteboard for everyone (Phase 09). */
  | { t: "board"; open: boolean }
  /** Part of an annotation stroke over a shared screen (Phase 10). */
  | { t: "ann"; id: string; c: number; pts: number[]; end: boolean }
  /** Clear annotations: your own, or everyone's (presenter and host only). */
  | { t: "ann-clear"; all: boolean }
  /** The presenter lets everyone annotate, or only themselves and the host. */
  | { t: "ann-allow"; on: boolean }
  /** This person turned captions on or off; speakers caption while anyone wants them. */
  | { t: "cc"; on: boolean }
  /** "Your sound plays here", sent once to someone who starts to talk. ok: false when blocked. */
  | { t: "heard"; ok: boolean }
  /** The meeting's notes changed: read them again. Carries no text, so nothing can be faked. */
  | { t: "notes" }
  /** A caption of the sender's own speech, made on their device (REC-04). */
  | { t: "cap"; id: string; text: string; final: boolean; l?: string }
  /** A reaction, by its place in the list (D-083). */
  | { t: "react"; e: number }
  /** A host shows one person large for everyone, or nobody. */
  | { t: "spot"; id: string | null }
  /** A host had someone picked at random. */
  | { t: "pick"; id: string };

/** As many as there are in reactions.tsx. */
const REACTION_COUNT = 7;

/** Annotation pen colours (red, yellow, green, blue, white): readable on most screens. */
export const ANN_COLORS = ["#ea4335", "#fbbc04", "#34a853", "#4285f4", "#ffffff"] as const;
/** Points are sent as whole numbers from 0 to ANN_SCALE across the shared image. */
export const ANN_SCALE = 10_000;
/** Most coordinates (x and y each count) in one message, to stay well under the size limit. */
export const ANN_MAX_COORDS = 400;

/** Parse a data message from another participant, ignoring anything malformed or oversized. */
export function parseCallMessage(bytes: Uint8Array): CallMessage | null {
  if (bytes.byteLength > 8_000) return null;
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof value !== "object" || value === null) return null;
    const v = value as Record<string, unknown>;
    if (v.t === "chat" && typeof v.text === "string" && typeof v.id === "string") {
      const text = v.text.trim().slice(0, 2000);
      return text ? { t: "chat", id: v.id.slice(0, 40), text } : null;
    }
    if (v.t === "react") {
      return typeof v.e === "number" && Number.isInteger(v.e) && v.e >= 0 && v.e < REACTION_COUNT
        ? { t: "react", e: v.e }
        : null;
    }
    if (v.t === "spot" && (v.id === null || (typeof v.id === "string" && v.id.length <= 64)))
      return { t: "spot", id: v.id };
    if (v.t === "pick" && typeof v.id === "string" && v.id.length <= 64)
      return { t: "pick", id: v.id };
    if (v.t === "notes") return { t: "notes" };
    if (v.t === "lower") return { t: "lower" };
    if (v.t === "hand" && typeof v.up === "boolean") return { t: "hand", up: v.up };
    if (v.t === "board" && typeof v.open === "boolean") return { t: "board", open: v.open };
    if (v.t === "ann") return parseStroke(v);
    if (v.t === "ann-clear" && typeof v.all === "boolean") return { t: "ann-clear", all: v.all };
    if (v.t === "ann-allow" && typeof v.on === "boolean") return { t: "ann-allow", on: v.on };
    if (v.t === "heard" && typeof v.ok === "boolean") return { t: "heard", ok: v.ok };
    if (v.t === "cc" && typeof v.on === "boolean") return { t: "cc", on: v.on };
    if (
      v.t === "cap" &&
      typeof v.id === "string" &&
      /^[A-Za-z0-9-]{1,40}$/.test(v.id) &&
      typeof v.text === "string" &&
      typeof v.final === "boolean"
    ) {
      const text = v.text.trim().slice(0, 500);
      const l = typeof v.l === "string" && /^[A-Za-z-]{2,12}$/.test(v.l) ? { l: v.l } : {};
      return text ? { t: "cap", id: v.id, text, final: v.final, ...l } : null;
    }
    return null;
  } catch {
    return null;
  }
}

function parseStroke(v: Record<string, unknown>): CallMessage | null {
  const { id, c, pts, end } = v;
  if (typeof id !== "string" || !/^[A-Za-z0-9-]{1,40}$/.test(id)) return null;
  if (typeof c !== "number" || !Number.isInteger(c) || c < 0 || c >= ANN_COLORS.length) return null;
  if (typeof end !== "boolean" || !Array.isArray(pts)) return null;
  if (pts.length % 2 !== 0 || pts.length > ANN_MAX_COORDS) return null;
  const ok = pts.every(
    (n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= ANN_SCALE,
  );
  return ok ? { t: "ann", id, c, pts: pts as number[], end } : null;
}

/** A message from Connect's server (it has no sender in the room). */
export type ServerMessage =
  /** Meeting permissions changed (HOST-05). */
  | { t: "perm"; chat: boolean; unmute: boolean; camera: boolean; share: "everyone" | "host" }
  /** Your breakout room changed: reconnect through /enter (HOST-06). */
  | { t: "move"; closed: boolean }
  /** A message from the host to every room. */
  | { t: "notice"; from: string; text: string }
  /** The host let you talk or draw, or made you a co-host. */
  | { t: "you"; action: "allow_talk" | "allow_draw" | "cohost" }
  /** A host in another room dealt with your hand. */
  | { t: "lower" }
  /** For hosts: a hand went up or down in a breakout room they are not in. */
  | { t: "hand"; id: string; name: string; room: number; up: boolean }
  /** Someone started or stopped recording (REC-03). */
  | { t: "rec"; on: boolean; by: string; kind: "local" | "lesson" }
  | { t: "rec_paused"; paused: boolean; sinceMs: number }
  /** A poll, a question or the countdown changed: ask how things stand (D-083). */
  | { t: "act"; what: "poll" | "question" | "timer" };

export function parseServerMessage(bytes: Uint8Array): ServerMessage | null {
  if (bytes.byteLength > 4_000) return null;
  try {
    const v = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (typeof v !== "object" || v === null) return null;
    if (v.t === "lower") return { t: "lower" };
    if (v.t === "perm") {
      const { chat, unmute, camera, share } = v;
      if (typeof chat !== "boolean" || typeof unmute !== "boolean" || typeof camera !== "boolean")
        return null;
      return { t: "perm", chat, unmute, camera, share: share === "host" ? "host" : "everyone" };
    }
    if (v.t === "act" && (v.what === "poll" || v.what === "question" || v.what === "timer"))
      return { t: "act", what: v.what };
    if (v.t === "move") return { t: "move", closed: v.closed === true };
    if (v.t === "notice" && typeof v.text === "string" && typeof v.from === "string") {
      return { t: "notice", from: v.from.slice(0, 100), text: v.text.slice(0, 300) };
    }
    if (v.t === "rec_paused" && typeof v.paused === "boolean" && typeof v.sinceMs === "number")
      return { t: "rec_paused", paused: v.paused, sinceMs: v.sinceMs };
    if (v.t === "rec" && typeof v.on === "boolean") {
      const by = typeof v.by === "string" ? v.by.slice(0, 100) : "";
      return { t: "rec", on: v.on, by, kind: v.kind === "lesson" ? "lesson" : "local" };
    }
    if (
      v.t === "hand" &&
      typeof v.id === "string" &&
      typeof v.name === "string" &&
      typeof v.room === "number" &&
      typeof v.up === "boolean"
    ) {
      return { t: "hand", id: v.id, name: v.name.slice(0, 100), room: v.room, up: v.up };
    }
    if (
      v.t === "you" &&
      (v.action === "allow_talk" || v.action === "allow_draw" || v.action === "cohost")
    ) {
      return { t: "you", action: v.action };
    }
    return null;
  } catch {
    return null;
  }
}

/** Whether the media room says that its whiteboard is open. Only Connect's server writes it. */
export function boardIsOpen(metadata: string | undefined): boolean {
  try {
    return (JSON.parse(metadata || "{}") as { board?: unknown } | null)?.board === true;
  } catch {
    return false;
  }
}

/** Minutes and seconds left on a breakout timer, as "4:05". */
export function timeLeft(endsAt: string | null, now: number): string | null {
  if (!endsAt) return null;
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function encodeCallMessage(m: CallMessage): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(JSON.stringify(m)) as Uint8Array<ArrayBuffer>;
}

/** Initials for a tile with the camera off. */
export function initials(name: string): string {
  const parts = name
    .replace(/\(Guest\)/, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  return ((parts[0]![0] ?? "") + (parts.length > 1 ? (parts.at(-1)![0] ?? "") : "")).toUpperCase();
}
