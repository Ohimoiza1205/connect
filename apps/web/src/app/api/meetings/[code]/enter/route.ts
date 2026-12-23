import { cookies } from "next/headers";
import { z } from "zod";
import { enterMeeting, meetingByCode } from "@/server/calls/attendees";
import { readJson } from "@/server/body";
import { guestCookieName, json, sameOrigin } from "@/server/calls/http";
import { cleanDisplayName } from "@/server/calls/steps";
import { clientIp } from "@/server/ip";
import { isMeetingCode } from "@/server/meetings/code";
import { passCookieName } from "@/server/meetings/pass";
import { networkKey } from "@/server/rate";
import { destinationFor, getSession } from "@/server/session";

const body = z.object({ name: z.string().max(200).optional() });

/** Ask to enter a call; called again while waiting in the lobby (D-025). */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const { code } = await ctx.params;
  if (!isMeetingCode(code)) return json({ error: "not_found" }, 404);
  const parsed = body.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const session = await getSession();
  if (session && destinationFor(session.user)) return json({ error: "account_not_ready" }, 403);
  const meeting = await meetingByCode(code);
  if (!meeting) return json({ error: "not_found" }, 404);

  const jar = await cookies();
  const guestName = session ? null : cleanDisplayName(parsed.data.name ?? "");
  const { response, newGuestKey } = await enterMeeting({
    meeting,
    viewer: session ? session.user : null,
    guestKey: jar.get(guestCookieName(meeting.id))?.value,
    guestName,
    network: networkKey(clientIp(req.headers)),
    sessionId: session?.session.id,
    passCookie: jar.get(passCookieName(meeting.id))?.value,
  });
  if (newGuestKey) {
    jar.set(guestCookieName(meeting.id), newGuestKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      // "lax": also when the link is opened again from an email or a chat.
      sameSite: "lax",
      // The page of the link reads it too: a guest who reloads is still in the meeting.
      path: "/",
      maxAge: 12 * 3600,
    });
  }
  return json(response);
}
