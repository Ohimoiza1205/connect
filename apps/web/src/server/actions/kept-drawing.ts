"use server";
import { headers } from "next/headers";
import { keptDrawing } from "@/lib/kept-drawing";
import { audit } from "@/server/audit";
import { createKeptBoard } from "@/server/boards/service";
import { NEW_ITEMS_PER_HOUR, SLOW_DOWN } from "@/server/limits";
import { consume } from "@/server/rate";
import { requireActiveUser } from "@/server/session";

/** Saves the home page drawing as the person's own whiteboard. The input is untrusted. */
export async function keepDrawingAsBoard(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { user } = await requireActiveUser();
  const parsed = keptDrawing.safeParse(input);
  if (!parsed.success) return { ok: false, message: "This drawing cannot be saved." };
  if (!(await consume(`new-board:${user.id}`, NEW_ITEMS_PER_HOUR, 3600)))
    return { ok: false, message: SLOW_DOWN };
  const id = await createKeptBoard(user.id, parsed.data);
  await audit("board_created", {
    actorId: user.id,
    targetId: id,
    headers: await headers(),
    meta: { from: "home_page" },
  });
  return { ok: true, id };
}
