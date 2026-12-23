"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clientIp } from "@/server/ip";
import { answer, invitationByLink, invitationOf, type Invitation } from "@/server/meetings/absence";
import { consume, networkKey } from "@/server/rate";
import { requireActiveUser } from "@/server/session";

/** "2026-12-28 1798476000000": the date someone chose, and the start they saw beside it. */
const CHOICE = /^(\d{4}-\d{2}-\d{2})? (\d{1,15})$/;

async function say(
  i: Invitation,
  by: "link" | "me",
  fd: FormData,
): Promise<"" | "changed" | "often"> {
  const choice = CHOICE.exec(String(fd.get("date") ?? ""));
  if (!choice) return "changed";
  if (!(await consume(`answer:${by}:${i.id}`, 30, 86_400))) return "often";
  const done = await answer(i, choice[1] ?? "", Number(choice[2]), fd.get("act") !== "come");
  return done === "ok" ? "" : "changed";
}

/** From the address in an email, without signing in. The address is the only key, and only to this. */
export async function answerByLink(id: string, s: string, fd: FormData) {
  id = String(id);
  s = String(s);
  const back = `/invitation/${encodeURIComponent(id)}?s=${encodeURIComponent(s)}`;
  const network = networkKey(clientIp(await headers()));
  if (!(await consume(`answer-net:${network}`, 120, 3600))) redirect(`${back}&note=often`);
  const found = await invitationByLink(id, s);
  if (!found) redirect(back);
  const note = await say(found, "link", fd);
  redirect(note ? `${back}&note=${note}` : `${back}&note=said`);
}

/** From the meeting's own page. */
export async function answerInvitation(meetingId: string, fd: FormData) {
  const { user } = await requireActiveUser();
  const found = await invitationOf(String(meetingId), user);
  if (!found) redirect("/meetings");
  const note = await say(found, "me", fd);
  revalidatePath("/home");
  revalidatePath("/meetings");
  redirect(`/meetings/${found.meetingId}${note ? `?answer=${note}` : ""}`);
}
