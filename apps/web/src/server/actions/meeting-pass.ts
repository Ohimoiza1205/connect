"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { clientIp } from "@/server/ip";
import { isMeetingCode } from "@/server/meetings/code";
import { passCookieName, passProof } from "@/server/meetings/pass";
import { checkPasscode } from "@/server/meetings/service";
import { getActiveSession } from "@/server/session";
import { clearRate, consume, networkKey } from "@/server/rate";

export type PassState = { error?: string };

const MAX_TRIES = 10;
const MAX_TRIES_PER_MEETING = 500;
const WINDOW_SECONDS = 15 * 60;

/** Check a meeting passcode. Ten wrong tries in 15 minutes from one network pauses attempts. */
export async function enterPasscode(_prev: PassState, formData: FormData): Promise<PassState> {
  const code = String(formData.get("code") ?? "");
  const passcode = String(formData.get("passcode") ?? "")
    .trim()
    .slice(0, 64);
  if (!isMeetingCode(code)) return { error: "This meeting link is not valid." };
  const prisma = db();
  const meeting = await prisma.meeting.findUnique({ where: { code } });
  if (!meeting?.passcodeHash) redirect(`/m/${code}`);
  const h = await headers();
  // Counted before the check, so a burst of parallel tries cannot slip past the limit. The second
  // limit covers one meeting being tried from many networks; people with an account have their own
  // tries, so a stranger who uses it up does not stop them.
  const session = await getActiveSession();
  const mine = `passcode:${meeting.id}:${session?.user.id ?? networkKey(clientIp(h))}`;
  const allowed =
    (await consume(mine, MAX_TRIES, WINDOW_SECONDS)) &&
    (session !== null ||
      (await consume(`passcode:${meeting.id}`, MAX_TRIES_PER_MEETING, WINDOW_SECONDS)));
  if (!allowed) {
    return {
      error: "Too many wrong tries. Please wait 15 minutes, or ask the host for the link again.",
    };
  }
  if (!passcode || !(await checkPasscode(passcode, meeting.passcodeHash))) {
    await audit("meeting_passcode_failed", {
      actorKind: "system",
      targetId: meeting.id,
      headers: h,
    });
    return { error: "That passcode is not right. Check with the host and try again." };
  }
  await clearRate(mine);
  (await cookies()).set(passCookieName(meeting.id), passProof(meeting.id, meeting.passcodeHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    // The page reads it, and so does the request to enter (/api/meetings/<code>/enter).
    path: "/",
    maxAge: 12 * 3600,
  });
  redirect(`/m/${code}`);
}
