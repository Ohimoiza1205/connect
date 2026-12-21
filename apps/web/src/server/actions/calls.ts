"use server";
import { redirect } from "next/navigation";
import { startDirectCall } from "@/server/direct-calls/service";
import { tooMany } from "@/server/limit";
import { requireActiveUser } from "@/server/session";

/** Ring someone (MEET-09) and open the call. Refusals go back to Messages with a note. */
export async function startCallAction(calleeId: string) {
  const { user } = await requireActiveUser();
  if (tooMany(`call:${user.id}`, 20, 10 * 60_000)) redirect("/messages?call=busy");
  const r = await startDirectCall(user, calleeId);
  if (!r.ok) redirect("/messages?call=refused");
  redirect(`/m/${r.code}`);
}
