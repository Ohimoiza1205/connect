/** Columns for an even gallery grid of n tiles, wider than tall (like Meet and Teams). */
export function gridColumns(n: number, narrow = false): number {
  if (n <= 1) return 1;
  if (narrow) return n <= 4 ? 1 : 2;
  if (n <= 2) return 2;
  if (n <= 4) return 2;
  if (n <= 9) return 3;
  if (n <= 16) return 4;
  return 5;
}

/** Most tiles shown at once; the rest are listed as "+N more" (big lectures, D-025). */
export const MAX_TILES = 25;

export type CallMessage =
  | { t: "chat"; id: string; text: string }
  | { t: "hand"; up: boolean }
  /** The host opened or closed the whiteboard for everyone (Phase 09). */
  | { t: "board"; open: boolean };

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
    if (v.t === "hand" && typeof v.up === "boolean") return { t: "hand", up: v.up };
    if (v.t === "board" && typeof v.open === "boolean") return { t: "board", open: v.open };
    return null;
  } catch {
    return null;
  }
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
