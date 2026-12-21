import { json } from "@/server/calls/http";
import { callStateForCaller } from "@/server/direct-calls/service";
import { getSession } from "@/server/session";

/** For the caller: whether the person they rang answered (MEET-09). */
export async function GET(req: Request) {
  const session = await getSession();
  const meeting = new URL(req.url).searchParams.get("meeting") ?? "";
  if (!session || !/^[0-9a-f-]{36}$/.test(meeting)) return json({ state: null });
  const c = await callStateForCaller(meeting, session.user.id);
  return json({ state: c?.state ?? null, name: c?.callee.name ?? null });
}
