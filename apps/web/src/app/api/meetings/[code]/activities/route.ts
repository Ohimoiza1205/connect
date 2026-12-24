import { z } from "zod";
import {
  addPoll,
  answerQuestion,
  ask,
  closePoll,
  deletePoll,
  openPoll,
  readActivities,
  removeQuestion,
  setTimer,
  vote,
  voteQuestion,
} from "@/server/activities/service";
import { ACTIVITY_LIMITS } from "@/server/activities/rules";
import { readJson } from "@/server/body";
import { callerInMeeting } from "@/server/calls/caller";
import { json } from "@/server/calls/http";
import { isModerator } from "@/server/calls/rules";
import { consume } from "@/server/rate";

const id = z.uuid();
const body = z.discriminatedUnion("do", [
  z.object({ do: z.literal("read") }),
  z.object({
    do: z.literal("vote"),
    id,
    choices: z.array(z.number().int()).max(ACTIVITY_LIMITS.options),
  }),
  z.object({
    do: z.literal("ask"),
    text: z.string().trim().min(1).max(ACTIVITY_LIMITS.question),
  }),
  z.object({ do: z.literal("up"), id, on: z.boolean() }),
  z.object({ do: z.literal("unask"), id }),
  // From here on for hosts and co-hosts.
  z
    .object({
      do: z.literal("poll"),
      question: z.string().trim().min(1).max(ACTIVITY_LIMITS.question),
      options: z
        .array(z.string().trim().min(1).max(ACTIVITY_LIMITS.option))
        .min(2)
        .max(ACTIVITY_LIMITS.options),
      multiple: z.boolean(),
      anonymous: z.boolean(),
      correct: z.array(z.number().int().min(0)).max(ACTIVITY_LIMITS.options),
      open: z.boolean(),
    })
    .refine((p) => p.correct.every((c) => c < p.options.length))
    // More than one right answer that nobody could give.
    .refine((p) => p.multiple || p.correct.length < 2),
  z.object({ do: z.literal("open"), id }),
  z.object({ do: z.literal("close"), id }),
  z.object({ do: z.literal("delete"), id }),
  z.object({ do: z.literal("answered"), id, on: z.boolean() }),
  z.object({
    do: z.literal("timer"),
    seconds: z
      .number()
      .int()
      .min(0)
      .max(ACTIVITY_LIMITS.timerMinutes * 60),
  }),
]);
type Input = z.infer<typeof body>;
const ANYONE = new Set<Input["do"]>(["read", "vote", "ask", "up", "unask"]);

/**
 * Polls, questions and the countdown of a call (D-081), for people in it, guests included. Each
 * answer is how everything stands now.
 */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const r = await callerInMeeting(req, (await ctx.params).code);
  if ("error" in r) return r.error;
  const { meeting: m, attendee: me } = r;
  if (m.kind === "call") return json({ error: "not_found" }, 404);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const input = parsed.data;
  if (!ANYONE.has(input.do) && !isModerator(me.role)) return json({ error: "host_only" }, 403);
  const [key, max] =
    input.do === "read" ? ["read", 120] : input.do === "ask" ? ["ask", 6] : ["act", 60];
  if (!(await consume(`activity-${key}:${me.id}`, max as number, 60)))
    return json({ error: "slow_down" }, 429);

  let ok: boolean | "ok" | "full" = true;
  switch (input.do) {
    case "vote":
      ok = await vote(m, me, input.id, input.choices);
      break;
    case "ask":
      ok = await ask(m, me, input.text);
      break;
    case "up":
      ok = await voteQuestion(m, me, input.id, input.on);
      break;
    case "unask":
      ok = await removeQuestion(m, me, input.id);
      break;
    case "poll":
      ok = await addPoll(m, me, input);
      break;
    case "open":
      ok = await openPoll(m, input.id);
      break;
    case "close":
      ok = await closePoll(m, input.id);
      break;
    case "delete":
      ok = await deletePoll(m, input.id);
      break;
    case "answered":
      ok = await answerQuestion(m, input.id, input.on);
      break;
    case "timer":
      await setTimer(m, input.seconds);
  }
  if (ok === "full") return json({ error: "full" }, 422);
  // Too late, or somebody else was faster: the state that comes back says it all.
  return json(await readActivities(m, me), ok ? 200 : 409);
}
