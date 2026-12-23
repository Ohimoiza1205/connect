import { notFound } from "next/navigation";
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
  const body = meetingIcs(meeting, meeting.host, attendees);
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-${meeting.code}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
