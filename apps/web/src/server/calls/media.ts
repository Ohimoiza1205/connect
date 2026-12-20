import "server-only";
import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { mediaEnv } from "@/lib/env";

/** The LiveKit HTTP API address for a ws:// or wss:// signalling URL. */
export function apiUrl(url: string): string {
  return url.replace(/^ws(s?):\/\//, "http$1://");
}

/**
 * A short-lived pass into one meeting's media room (SEC: short-lived media tokens). The room is
 * the meeting id, the identity is the attendee id. People can publish their camera, microphone
 * and screen share and send chat and raised hands over the data channel. They cannot change their
 * own name, role or metadata, so a guest cannot pose as the host.
 */
export async function mediaToken(opts: {
  meetingId: string;
  attendeeId: string;
  name: string;
  role: "host" | "participant" | "guest";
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
  });
  return { url: env.url, token: await at.toJwt() };
}

export function roomService(): RoomServiceClient | null {
  const env = mediaEnv();
  if (!env) return null;
  return new RoomServiceClient(apiUrl(env.url), env.apiKey, env.apiSecret);
}
