import "server-only";
import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { mediaEnv } from "@/lib/env";

/** The LiveKit HTTP API address for a ws:// or wss:// signalling URL. */
export function apiUrl(url: string): string {
  return url.replace(/^ws(s?):\/\//, "http$1://");
}

/**
 * A short-lived pass into one meeting's media room (SEC: short-lived media tokens). The room is
 * the meeting id, the identity is the attendee id. People can publish their camera, microphone
 * and send chat and raised hands over the data channel. Screen sharing is allowed only when
 * `canShare` is true (SHARE-04): LiveKit itself refuses a screen track from anyone else. People
 * cannot change their own name, role or metadata, so a guest cannot pose as the host.
 */
export async function mediaToken(opts: {
  meetingId: string;
  attendeeId: string;
  name: string;
  role: "host" | "participant" | "guest";
  canShare: boolean;
}): Promise<{ url: string; token: string } | null> {
  const env = mediaEnv();
  if (!env) return null;
  const at = new AccessToken(env.apiKey, env.apiSecret, {
    identity: opts.attendeeId,
    name: opts.name,
    ttl: "10m",
    metadata: JSON.stringify({ role: opts.role }),
    attributes: { role: opts.role },
  });
  at.addGrant({
    room: opts.meetingId,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canPublishSources: publishSources(opts.canShare),
  });
  return { url: env.url, token: await at.toJwt() };
}

export function roomService(): RoomServiceClient | null {
  const env = mediaEnv();
  if (!env) return null;
  return new RoomServiceClient(apiUrl(env.url), env.apiKey, env.apiSecret);
}

/** The media a person may send: always camera and microphone, the screen only when allowed. */
export function publishSources(canShare: boolean): TrackSource[] {
  return canShare
    ? [
        TrackSource.CAMERA,
        TrackSource.MICROPHONE,
        TrackSource.SCREEN_SHARE,
        TrackSource.SCREEN_SHARE_AUDIO,
      ]
    : [TrackSource.CAMERA, TrackSource.MICROPHONE];
}

/** Whether a person in this meeting may share their screen (the host always may). */
export function mayShare(meeting: { screenShare: string }, role: string): boolean {
  return role === "host" || meeting.screenShare !== "host";
}
