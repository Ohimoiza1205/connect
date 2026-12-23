import { json } from "@/server/calls/http";
import { pulseFor } from "@/server/home/pulse";
import { getActiveSession } from "@/server/session";

/** Ringing call and unread counts for the signed-in person (the app asks every few seconds). */
export async function GET() {
  const session = await getActiveSession();
  if (!session) return json({ signedOut: true }, 401);
  return json(await pulseFor(session.user.id));
}
