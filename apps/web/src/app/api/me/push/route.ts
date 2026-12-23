import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { addDevice, hasDevice, removeDevice } from "@/server/push/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const key = z.string().max(200);
const Device = z.object({
  endpoint: z.string().max(1024),
  p256dh: key,
  auth: key,
});
const Address = Device.pick({ endpoint: true });

/** Call alerts on this device (D-059): on. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  if (!(await consume(`push:${session.user.id}`, 30, 3600))) {
    return json({ error: "slow_down" }, 429);
  }
  const body = Device.safeParse(await readJson(req));
  if (!body.success) return json({ error: "bad_request" }, 400);
  return (await addDevice(session, body.data)) === "ok"
    ? json({ ok: true })
    : json({ error: "refused" }, 403);
}

/** Whether they are on for this sign-in on this device. */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const body = Address.safeParse(await readJson(req));
  if (!body.success) return json({ error: "bad_request" }, 400);
  return json({ on: await hasDevice(session, body.data.endpoint) });
}

/** Off. */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const body = Address.safeParse(await readJson(req));
  if (!body.success) return json({ error: "bad_request" }, 400);
  await removeDevice(session, body.data.endpoint);
  return json({ ok: true });
}
