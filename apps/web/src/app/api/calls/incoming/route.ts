import { json } from "@/server/calls/http";
import { incomingCall } from "@/server/direct-calls/service";
import { destinationFor, getSession } from "@/server/session";

/** The call ringing for the signed-in person, if any (polled by the app every few seconds). */
export async function GET() {
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ call: null });
  const call = await incomingCall(session.user.id);
  return json({ call: call ? { id: call.id, callerName: call.caller.name } : null }, 200);
}
