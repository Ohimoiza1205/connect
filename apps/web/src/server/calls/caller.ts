import "server-only";
import { cookies } from "next/headers";
import { isMeetingCode } from "../meetings/code";
import { destinationFor, getSession } from "../session";
import { admittedAttendee, meetingByCode } from "./attendees";
import { guestCookieName, json, sameOrigin } from "./http";
import { meetingIsOpen } from "./rules";

/** For requests made from inside a call: the meeting and who is asking, guests included. */
export async function callerInMeeting(req: Request, code: string) {
  if (!sameOrigin(req)) return { error: json({ error: "bad_origin" }, 403) };
  if (!isMeetingCode(code)) return { error: json({ error: "not_found" }, 404) };
  const session = await getSession();
  if (session && destinationFor(session.user)) {
    return { error: json({ error: "account_not_ready" }, 403) };
  }
  const meeting = await meetingByCode(code);
  if (!meeting || !meetingIsOpen(meeting)) return { error: json({ error: "not_found" }, 404) };
  const jar = await cookies();
  const attendee = await admittedAttendee(
    meeting,
    session?.user ?? null,
    jar.get(guestCookieName(meeting.id))?.value,
  );
  if (!attendee) return { error: json({ error: "not_in_call" }, 403) };
  return { meeting, attendee, session };
}
