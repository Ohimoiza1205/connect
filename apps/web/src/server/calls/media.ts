import "server-only";
import { AccessToken, DataPacket_Kind, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { roomName, type CallRole, type Sources } from "./rules";
import { mediaEnv } from "@/lib/env";
import { pairFor } from "@/lib/person-colour";

/** The LiveKit HTTP API address for a ws:// or wss:// signalling URL. */
export function apiUrl(url: string): string {
  return url.replace(/^ws(s?):\/\//, "http$1://");
}

/**
 * A short-lived pass into one media room (SEC: short-lived media tokens). The room is the
 * meeting id, or a breakout room of it (Phase 14). The identity is the attendee id. What a person
 * may publish comes from `sources` (see rules.ts): LiveKit itself refuses anything else. People
 * cannot change their own name, role or attributes, so a guest cannot pose as the host.
 */
export async function mediaToken(opts: {
  room: string;
  attendeeId: string;
  name: string;
  role: CallRole;
  /** Whose colour to show: the account, so it matches the rest of the app. Only a number is sent. */
  colourOf: string;
  sources: Sources;
  /** The host let this person draw on the whiteboard. */
  draw?: boolean;
  /** Their voice is kept with the lesson, because they said yes (D-098). */
  keep?: string | null;
}): Promise<{ url: string; token: string } | null> {
  const env = mediaEnv();
  if (!env) return null;
  const at = new AccessToken(env.apiKey, env.apiSecret, {
    identity: opts.attendeeId,
    name: opts.name,
    ttl: "10m",
    metadata: JSON.stringify({ role: opts.role }),
    attributes: {
      role: opts.role,
      tone: String(pairFor(opts.colourOf)),
      draw: opts.draw ? "1" : "",
      keep: opts.keep ?? "",
    },
  });
  at.addGrant({
    room: opts.room,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canPublishSources: publishSources(opts.sources),
  });
  return { url: env.url, token: await at.toJwt() };
}

export function roomService(): RoomServiceClient | null {
  const env = mediaEnv();
  if (!env) return null;
  return new RoomServiceClient(apiUrl(env.url), env.apiKey, env.apiSecret);
}

/** LiveKit track sources for what a person may send. */
export function publishSources(s: Sources): TrackSource[] {
  return [
    ...(s.camera ? [TrackSource.CAMERA] : []),
    ...(s.microphone ? [TrackSource.MICROPHONE] : []),
    ...(s.screen ? [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] : []),
  ];
}

/**
 * A message from the server to people in a media room (no sender, so the call screen knows it
 * came from Connect and not from another participant).
 */
export async function serverMessage(
  rooms: RoomServiceClient,
  room: string,
  message: Record<string, unknown>,
  identities?: string[],
) {
  await rooms
    .sendData(room, new TextEncoder().encode(JSON.stringify(message)), DataPacket_Kind.RELIABLE, {
      destinationIdentities: identities,
      topic: "connect",
    })
    .catch(() => undefined);
}

/**
 * The whiteboard is open for everyone in the main room. Kept on the media room itself, so it is
 * known to people who join later (the host too, after leaving and coming back) and is forgotten
 * when the call is over. Only the server can write it.
 */
export async function rememberBoardOpen(meetingId: string, open: boolean) {
  await roomService()
    ?.updateRoomMetadata(roomName(meetingId, null), JSON.stringify({ board: open }))
    .catch(() => undefined);
}
