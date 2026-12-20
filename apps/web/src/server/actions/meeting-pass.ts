"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { clientIp, truncateIp } from "@/server/ip";
import { isMeetingCode } from "@/server/meetings/code";
import { passCookieName, passProof } from "@/server/meetings/pass";
import { checkPasscode } from "@/server/meetings/service";

export type PassState = { error?: string };

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60_000;

/** Check a meeting passcode. Ten wrong tries in 15 minutes from one network pauses attempts. */
export async function enterPasscode(_prev: PassState, formData: FormData): Promise<PassState> {
  const code = String(formData.get("code") ?? "");
  const passcode = String(formData.get("passcode") ?? "").trim();
  if (!isMeetingCode(code)) return { error: "This meeting link is not valid." };
  const prisma = db();
  const meeting = await prisma.meeting.findUnique({ where: { code } });
  if (!meeting?.passcodeHash) redirect(`/m/${code}`);
  const h = await headers();
  const ipPrefix = truncateIp(clientIp(h));
  const failures = await prisma.auditEvent.count({
    where: {
      action: "meeting_passcode_failed",
      targetId: meeting.id,
      ipPrefix,
      createdAt: { gt: new Date(Date.now() - WINDOW_MS) },
    },
  });
  if (failures >= MAX_FAILURES) {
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
  (await cookies()).set(passCookieName(meeting.id), passProof(meeting.id, meeting.passcodeHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/m/${code}`,
    maxAge: 12 * 3600,
  });
  redirect(`/m/${code}`);
}
