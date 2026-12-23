import type { JoinRoute } from "../policy";

/**
 * Attendee states stored in meeting_attendee. "ended" means: was in the call when the host ended
 * it. It gives no way back in, but the person keeps what they took part in. "ask" means: was removed
 * from an earlier session (askFirst), and has not asked to come back yet.
 */
export type AttendeeState = "waiting" | "admitted" | "denied" | "removed" | "ended" | "ask";

/**
 * Someone the host kept out: nothing of the meeting is shown to them, whatever invitation, class or
 * earlier visit they have, until the host lets them in again.
 */
export function isKeptOut(place: { state: string; askFirst: boolean } | null | undefined): boolean {
  if (!place) return false;
  if (place.state === "removed" || place.state === "denied") return true;
  return place.askFirst && place.state !== "admitted";
}

/** How long someone who was not let in waits before the host can be asked again. */
export const ASK_AGAIN_MS = 5 * 60_000;

export type EnterResult =
  | { kind: "admitted" }
  | { kind: "waiting" }
  | {
      kind: "refused";
      reason: "denied" | "removed" | "guests_paused" | Exclude<JoinRoute, "join" | "lobby">;
    };

/**
 * What happens when someone asks to enter a call, from the join rules (joinRoute) and their
 * state in this session of the meeting. Removed people stay out until the next session; people
 * the host already admitted can rejoin after a dropped connection without waiting again.
 * sinceMs: how long they have been in that state. askFirst: they were removed from an earlier
 * session, so the host decides before they come back, whatever the settings say.
 */
export function enterStep(
  route: JoinRoute,
  previous: AttendeeState | null,
  { sinceMs = 0, askFirst = false } = {},
): EnterResult {
  if (route !== "join" && route !== "lobby") return { kind: "refused", reason: route };
  if (previous === "removed") return { kind: "refused", reason: "removed" };
  if (route === "join" && !askFirst) return { kind: "admitted" };
  if (previous === "denied" && sinceMs < ASK_AGAIN_MS) return { kind: "refused", reason: "denied" };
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
