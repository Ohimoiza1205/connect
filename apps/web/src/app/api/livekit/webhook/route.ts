import { WebhookReceiver } from "livekit-server-sdk";
import { mediaEnv } from "@/lib/env";
import { readBytes } from "@/server/body";
import { noteCall } from "@/server/calls/history";
import { json } from "@/server/calls/http";
import { reconcileRoom } from "@/server/calls/live";
import { meetingIdOfRoom } from "@/server/calls/rules";
import { sawLive } from "@/server/calls/session";
import { errorText, log } from "@/server/ops/log";

/**
 * Events from the video server, signed with the LiveKit API secret. When someone connects, check
 * them against the database at once: a pass works for up to ten minutes after it was made, and a
 * host may have removed that person since (SEC-11). Without this hook set up in LiveKit, the
 * once-a-minute check in the jobs tick does the same, only later.
 */
export async function POST(req: Request) {
  const env = mediaEnv();
  const raw = env ? await readBytes(req, 256 * 1024) : null;
  if (!env || !raw) return json({ error: "not_found" }, 404);
  let event;
  try {
    event = await new WebhookReceiver(env.apiKey, env.apiSecret).receive(
      new TextDecoder().decode(raw),
      req.headers.get("authorization") ?? "",
    );
  } catch {
    return json({ error: "not_found" }, 404);
  }
  if (event.event === "participant_joined" && event.room?.name) {
    try {
      await reconcileRoom(event.room.name);
    } catch (error) {
      // Answer 200 anyway: the jobs tick checks again within a minute.
      log("warn", "livekit_webhook_failed", { error: errorText(error) });
    }
  }
  if (event.event === "participant_left" && event.room?.name) {
    await sawLive(meetingIdOfRoom(event.room.name)).catch(() => undefined);
  }
  if (/^participant_(joined|left)$/.test(event.event ?? "") && event.room?.name) {
    // Only when to look: someone who leaves one room may be on the way to another.
    await noteCall(meetingIdOfRoom(event.room.name)).catch(() => undefined);
  }
  return json({ ok: true });
}
