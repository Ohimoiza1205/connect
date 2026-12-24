import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import type { MeetingAttendee } from "@/generated/prisma/client";
import { accountsEnv } from "@/lib/env";
import type { MeetingWithInvites } from "../calls/attendees";
import { roomService, serverMessage } from "../calls/media";
import { allRooms, isModerator } from "../calls/rules";
import { db } from "../db";
import { notesDay } from "../meetings/notebook-rules";
import {
  ACTIVITY_LIMITS,
  byWanted,
  cleanChoices,
  viewPoll,
  viewTimer,
  type ActivitiesView,
  type PollView,
} from "./rules";

/**
 * Polls, questions with votes and a countdown in a call (D-081). Everything is kept on the server:
 * people who join late see it, breakout rooms share it, and nobody can answer twice.
 */

export type Caller = Pick<MeetingAttendee, "id" | "userId" | "displayName" | "role">;

/** The same person has the same key in one poll and another one in the next. */
function keyOf(about: string, who: Caller): string {
  return createHmac("sha256", accountsEnv().BETTER_AUTH_SECRET)
    .update(`activity:${about}:${who.userId ?? `guest:${who.id}`}`)
    .digest("base64url")
    .slice(0, 32);
}

/** Something changed: every call screen, in every room, asks again. Says nothing about what. */
async function tell(m: MeetingWithInvites, what: "poll" | "question" | "timer") {
  const rooms = roomService();
  if (!rooms) return;
  await Promise.all(
    allRooms(m.id, m.breakoutCount).map((r) => serverMessage(rooms, r, { t: "act", what })),
  );
}

export async function readActivities(m: MeetingWithInvites, me: Caller): Promise<ActivitiesView> {
  const isMod = isModerator(me.role);
  const day = notesDay(m, new Date());
  const [polls, questions, timer] = await Promise.all([
    db().meetingPoll.findMany({
      where: {
        meetingId: m.id,
        // What was written ahead waits for the hosts, whatever day it is for.
        OR: [{ day, state: { not: "draft" } }, ...(isMod ? [{ state: "draft" }] : [])],
      },
      include: { votes: { select: { voterKey: true, name: true, choices: true } } },
      orderBy: [{ openedAt: { sort: "desc", nulls: "first" } }, { createdAt: "asc" }],
      take: ACTIVITY_LIMITS.pollsPerDay,
    }),
    db().meetingQuestion.findMany({
      where: { meetingId: m.id, day },
      include: { votes: { select: { voterKey: true } } },
      orderBy: { createdAt: "asc" },
      take: ACTIVITY_LIMITS.questionsPerDay,
    }),
    db().meeting.findUnique({
      where: { id: m.id },
      select: { timerEndsAt: true, timerSeconds: true },
    }),
  ]);
  const now = new Date();
  return {
    polls: polls.map((p) => viewPoll(p, keyOf(p.id, me), isMod)),
    questions: questions
      .map((q) => ({
        q,
        votes: q.votes.length,
        answered: q.answeredAt !== null,
        at: q.createdAt.getTime(),
      }))
      .sort(byWanted)
      .map(({ q, votes, answered }) => {
        const key = keyOf(q.id, me);
        return {
          id: q.id,
          text: q.text,
          by: q.name,
          votes,
          voted: q.votes.some((v) => v.voterKey === key),
          mine: q.askerKey === key,
          answered,
        };
      }),
    timer: timer ? viewTimer(timer, now) : null,
    now: now.toISOString(),
  };
}

export type NewPoll = {
  question: string;
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  correct: number[];
  /** Ask it now, or keep it for later. */
  open: boolean;
};

export async function addPoll(
  m: MeetingWithInvites,
  me: Caller,
  p: NewPoll,
): Promise<"ok" | "full"> {
  const day = notesDay(m, new Date());
  const count = await db().meetingPoll.count({ where: { meetingId: m.id, day } });
  if (count >= ACTIVITY_LIMITS.pollsPerDay) return "full";
  const id = randomUUID();
  await db().meetingPoll.create({
    data: {
      id,
      meetingId: m.id,
      day,
      authorId: me.userId,
      question: p.question,
      options: p.options,
      multiple: p.multiple,
      anonymous: p.anonymous,
      correct: p.correct,
    },
  });
  if (p.open) await openPoll(m, id);
  return "ok";
}

/** One question at a time: asking the next one ends the last. */
export async function openPoll(m: MeetingWithInvites, id: string): Promise<boolean> {
  const day = notesDay(m, new Date());
  const [, opened] = await db().$transaction([
    db().meetingPoll.updateMany({
      where: { meetingId: m.id, state: "open", id: { not: id } },
      data: { state: "closed" },
    }),
    db().meetingPoll.updateMany({
      where: { id, meetingId: m.id, state: "draft" },
      data: { state: "open", day, openedAt: new Date() },
    }),
  ]);
  await tell(m, "poll");
  return opened.count === 1;
}

export async function closePoll(m: MeetingWithInvites, id: string): Promise<boolean> {
  const { count } = await db().meetingPoll.updateMany({
    where: { id, meetingId: m.id, state: "open" },
    data: { state: "closed" },
  });
  if (count) await tell(m, "poll");
  return count === 1;
}

export async function deletePoll(m: MeetingWithInvites, id: string): Promise<boolean> {
  const { count } = await db().meetingPoll.deleteMany({ where: { id, meetingId: m.id } });
  if (count) await tell(m, "poll");
  return count === 1;
}

/** Answering again changes the answer, for as long as the poll is open. */
export async function vote(
  m: MeetingWithInvites,
  me: Caller,
  pollId: string,
  choices: number[],
): Promise<boolean> {
  return db().$transaction(async (tx) => {
    // Held until the answer is written, so that nothing lands after the results were shown.
    const [poll] = await tx.$queryRaw<
      { options: string[]; multiple: boolean; anonymous: boolean }[]
    >`SELECT options, multiple, anonymous FROM meeting_poll
      WHERE id = ${pollId} AND "meetingId" = ${m.id} AND state = 'open' FOR SHARE`;
    const clean = poll && cleanChoices(poll, choices);
    if (!clean) return false;
    const key = { pollId, voterKey: keyOf(pollId, me) };
    const who = poll.anonymous ? {} : { userId: me.userId, name: me.displayName };
    await tx.meetingPollVote.upsert({
      where: { pollId_voterKey: key },
      create: { ...key, ...who, choices: clean },
      update: { choices: clean },
    });
    return true;
  });
}

export async function ask(m: MeetingWithInvites, me: Caller, text: string): Promise<"ok" | "full"> {
  const day = notesDay(m, new Date());
  const count = await db().meetingQuestion.count({ where: { meetingId: m.id, day } });
  if (count >= ACTIVITY_LIMITS.questionsPerDay) return "full";
  const id = randomUUID();
  await db().meetingQuestion.create({
    data: {
      id,
      meetingId: m.id,
      day,
      authorId: me.userId,
      askerKey: keyOf(id, me),
      name: me.displayName,
      text,
    },
  });
  await tell(m, "question");
  return "ok";
}

export async function voteQuestion(
  m: MeetingWithInvites,
  me: Caller,
  questionId: string,
  up: boolean,
): Promise<boolean> {
  const q = await db().meetingQuestion.findFirst({
    where: { id: questionId, meetingId: m.id, answeredAt: null },
    select: { askerKey: true },
  });
  const voterKey = keyOf(questionId, me);
  // Asking is wanting: your own question has no vote from you.
  if (!q || q.askerKey === voterKey) return false;
  if (up)
    await db().meetingQuestionVote.createMany({
      data: [{ questionId, voterKey }],
      skipDuplicates: true,
    });
  else await db().meetingQuestionVote.deleteMany({ where: { questionId, voterKey } });
  return true;
}

export async function answerQuestion(
  m: MeetingWithInvites,
  id: string,
  done: boolean,
): Promise<boolean> {
  const { count } = await db().meetingQuestion.updateMany({
    where: { id, meetingId: m.id },
    data: { answeredAt: done ? new Date() : null },
  });
  if (count) await tell(m, "question");
  return count === 1;
}

/** The person who asked takes it back, or a host takes it down. */
export async function removeQuestion(
  m: MeetingWithInvites,
  me: Caller,
  id: string,
): Promise<boolean> {
  const { count } = await db().meetingQuestion.deleteMany({
    where: {
      id,
      meetingId: m.id,
      ...(isModerator(me.role) ? {} : { askerKey: keyOf(id, me) }),
    },
  });
  if (count) await tell(m, "question");
  return count === 1;
}

/** Zero stops it. */
export async function setTimer(m: MeetingWithInvites, seconds: number) {
  await db().meeting.update({
    where: { id: m.id },
    data: seconds
      ? { timerEndsAt: new Date(Date.now() + seconds * 1000), timerSeconds: seconds }
      : { timerEndsAt: null, timerSeconds: null },
  });
  await tell(m, "timer");
}

export type PastActivities = {
  day: string;
  polls: PollView[];
  questions: { id: string; text: string; by: string; votes: number; answered: boolean }[];
};

/** What was asked in a meeting, newest day first, for the page its host opens afterwards. */
export async function activitiesOf(meetingId: string): Promise<PastActivities[]> {
  const [polls, questions] = await Promise.all([
    db().meetingPoll.findMany({
      where: { meetingId, state: { not: "draft" } },
      include: { votes: { select: { voterKey: true, name: true, choices: true } } },
      orderBy: [{ day: "desc" }, { openedAt: "asc" }],
      take: 200,
    }),
    db().meetingQuestion.findMany({
      where: { meetingId },
      include: { votes: { select: { voterKey: true } } },
      orderBy: [{ day: "desc" }, { createdAt: "asc" }],
      take: 300,
    }),
  ]);
  const days = [...new Set([...polls, ...questions].map((x) => x.day))].sort().reverse();
  return days.map((day) => ({
    day,
    polls: polls.filter((p) => p.day === day).map((p) => viewPoll(p, null, true)),
    questions: questions
      .filter((q) => q.day === day)
      .map((q) => ({
        id: q.id,
        text: q.text,
        by: q.name,
        votes: q.votes.length,
        answered: q.answeredAt !== null,
        at: q.createdAt.getTime(),
      }))
      .sort(byWanted),
  }));
}
