import QRCode from "qrcode";
import { serverEnv } from "@/lib/env";
import { meetingBoard } from "@/server/boards/service";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";

/**
 * For writing on a tablet while the call goes on at the computer: the address of the whiteboard and
 * a picture of it for the tablet's camera. Only for the owner, who alone can open it outside the
 * call. The address opens nothing for anyone else. (POST, because only then does the browser say
 * where the question comes from.)
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const board = await meetingBoard(r.meeting);
  if (r.attendee.userId !== board.ownerId) return json({ error: "host_only" }, 403);
  const link = new URL(`/boards/${board.id}`, serverEnv().APP_URL).toString();
  const svg = await QRCode.toString(link, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  return json({ link, qr: `data:image/svg+xml,${encodeURIComponent(svg)}` });
}
