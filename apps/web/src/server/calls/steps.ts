import type { JoinRoute } from "../policy";

/**
 * Attendee states stored in meeting_attendee. "ended" means: was in the call when the host ended
 * it. It gives no way back in, but the person keeps what they took part in.
 */
export type AttendeeState = "waiting" | "admitted" | "denied" | "removed" | "ended";

export type EnterResult =
  | { kind: "admitted" }
  | { kind: "waiting" }
  | {
      kind: "refused";
      reason: "denied" | "removed" | "guests_paused" | Exclude<JoinRoute, "join" | "lobby">;
    };

/**
 * What happens when someone asks to enter a call, from the join rules (joinRoute) and their
 * previous state in this meeting. Removed and denied people stay out; people the host already
 * admitted can rejoin after a dropped connection without waiting again.
 */
export function enterStep(route: JoinRoute, previous: AttendeeState | null): EnterResult {
  if (route !== "join" && route !== "lobby") return { kind: "refused", reason: route };
  if (previous === "removed") return { kind: "refused", reason: "removed" };
  if (route === "join") return { kind: "admitted" };
  if (previous === "denied") return { kind: "refused", reason: "denied" };
  if (previous === "admitted") return { kind: "admitted" };
  return { kind: "waiting" };
}

/** Clean a display name typed by a guest: one line, no control characters, 1 to 60 characters. */
export function cleanDisplayName(raw: string): string | null {
  const name = raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (name.length < 1 || name.length > 60) return null;
  return name;
}

/** The most people who may wait in one meeting's lobby at once, to stop lobby flooding. */
export const MAX_WAITING = 100;
