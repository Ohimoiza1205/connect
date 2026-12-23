import { notFound } from "next/navigation";
import { normaliseEmail } from "@/server/crypto";
import { meetingForViewer } from "@/server/meetings/access";
import { meetingIcs } from "@/server/meetings/service";
import { getActiveSession } from "@/server/session";

/** Download the meeting as a calendar file. Host and invitees only. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return new Response("Sign in to download this invite.", { status: 401 });
  const { id } = await ctx.params;
  const found = await meetingForViewer(id, session.user);
  if (!found || found.meeting.kind !== "scheduled") notFound();
  const { meeting, isHost } = found;
  const attendees = isHost
    ? meeting.invites.filter((i) => !i.byName).map((i) => i.email)
    : [session.user.email];
  // The host's address is only for people the host invited by address.
  const email = normaliseEmail(session.user.email);
  const invite = meeting.invites.find((i) => i.userId === session.user.id || i.email === email);
  const knowsHost = isHost || Boolean(invite && !invite.byName);
  const body = meetingIcs(meeting, meeting.host, attendees, !knowsHost);
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-${meeting.code}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
