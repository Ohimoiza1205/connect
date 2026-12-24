import { json } from "@/server/calls/http";
import { requireStaff } from "@/server/admin/staff-auth";
import { photoAnswer } from "@/server/photos/answer";
import { photoForStaff } from "@/server/photos/service";

/** For the account page, which writes down who looked. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requireStaff("suspend_account");
  const data = await photoForStaff((await ctx.params).id);
  return data ? photoAnswer(data, 0) : json({ error: "not_found" }, 404);
}
