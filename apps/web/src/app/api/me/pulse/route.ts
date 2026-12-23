import { json } from "@/server/calls/http";
import { pulseFor } from "@/server/home/pulse";
import { destinationFor, getSession } from "@/server/session";

/** Ringing call and unread counts for the signed-in person (the app asks every few seconds). */
export async function GET() {
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ signedOut: true }, 401);
  return json(await pulseFor(session.user.id));
}
