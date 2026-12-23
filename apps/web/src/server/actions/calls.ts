"use server";
import { redirect } from "next/navigation";
import { startDirectCall } from "@/server/direct-calls/service";
import { consume } from "@/server/rate";
import { requireActiveUser } from "@/server/session";

/** Ring someone (MEET-09) and open the call. Refusals go back to Messages with a note. */
export async function startCallAction(calleeId: string) {
  const { user, session } = await requireActiveUser();
  if (!(await consume(`call:${user.id}`, 20, 600))) redirect("/messages?call=busy");
  const r = await startDirectCall(user, calleeId, session.id);
  if (!r.ok) redirect("/messages?call=refused");
  redirect(`/m/${r.code}`);
}
