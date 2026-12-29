import { NextResponse } from "next/server";
import { originInUse } from "@/lib/front";
import { safeNext } from "@/lib/safe-next";
import { db } from "@/server/db";
import { getActiveSession } from "@/server/session";

/** Opens a notification: marks it read and goes to its page (paths inside Connect only). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  const { id } = await ctx.params;
  const base = originInUse(req.headers);
  const home = new URL("/notifications", base);
  if (!session || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(home);
  const n = await db().notification.findFirst({ where: { id, userId: session.user.id } });
  if (!n) return NextResponse.redirect(home);
  if (!n.readAt) {
    await db().notification.update({ where: { id }, data: { readAt: new Date() } });
  }
  return NextResponse.redirect(new URL(safeNext(n.href, "/notifications"), base));
}
