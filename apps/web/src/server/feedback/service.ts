import "server-only";
import { z } from "zod";
import { FEEDBACK_KINDS, MAX_FEEDBACK } from "@/lib/feedback";
import { browserOf, pageShape } from "@/lib/problem";
import { db } from "../db";
import { isTaken, onceId } from "../once";
import { consume, networkKey } from "../rate";

const HOUR = 3600;
/** From one person or one network (a school) in an hour. */
const PER_SENDER = 10;
/** From everyone without an account in a day, so that nobody can bury what people wrote. */
const GUESTS_A_DAY = 200;

const input = z.object({
  kind: z.enum(Object.keys(FEEDBACK_KINDS) as [keyof typeof FEEDBACK_KINDS]),
  text: z.string().trim().min(1).max(MAX_FEEDBACK),
  page: z.string().max(300),
  once: z.string().max(36).optional(),
});

/** Keep what someone wrote to the Connect team. Staff read it in Admin, Feedback. */
export async function takeFeedback(
  body: unknown,
  from: { userId: string | null; ip: string | null; userAgent: string | null },
): Promise<{ ok: true } | { error: string; status: number }> {
  const parsed = input.safeParse(body);
  if (!parsed.success) return { error: "Write a few words first.", status: 400 };
  const { kind, text, page, once } = parsed.data;
  const sender = from.userId ?? networkKey(from.ip);
  const id = onceId("feedback", sender, once, text);
  const mayWrite =
    (await consume(`feedback:${sender}`, PER_SENDER, HOUR)) &&
    (from.userId !== null || (await consume("feedback:guests", GUESTS_A_DAY, 24 * HOUR)));
  if (!mayWrite) {
    return {
      error: "We got a lot of feedback from you. Please try again in an hour.",
      status: 429,
    };
  }
  try {
    await db().feedback.create({
      data: {
        id,
        userId: from.userId,
        kind,
        text,
        page: pageShape(page),
        browser: browserOf(from.userAgent),
      },
    });
  } catch (error) {
    // It arrived the first time, and only our answer was lost.
    if (!isTaken(error)) throw error;
  }
  return { ok: true };
}
