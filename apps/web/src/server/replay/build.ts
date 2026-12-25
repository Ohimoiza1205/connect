import "server-only";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { layOut, loudness, readPackets, writeWebm, type Packet } from "@/lib/replay/webm";
import { db } from "../db";
import { notify } from "../notify/service";
import { errorText, log } from "../ops/log";
import { scanUpload } from "../scan/service";
import { LATE_SOUND_MS } from "./live";

/**
 * After the lesson: what came in piece by piece becomes one history of the whiteboard and one file
 * for each voice, cut into pieces of a megabyte so that no request has to load all of it.
 */

export const PIECE_BYTES = 1024 * 1024;
/** One building it at a time. A server that stopped halfway gives it up after this long. */
const LEASE_MS = 5 * 60_000;
const MAX_TRIES = 6;
/** Unpacked, so that a broken piece cannot fill the memory. */
const MAX_UNPACKED = 250 * 1024 * 1024;
const unpack = promisify(gunzip);
const pack = promisify(gzip);

function pieces(data: Uint8Array): Buffer[] {
  const out: Buffer[] = [];
  for (let i = 0; i < data.length; i += PIECE_BYTES)
    out.push(Buffer.from(data.subarray(i, i + PIECE_BYTES)));
  return out;
}

async function boardOf(replayId: string, durationMs: number) {
  const parts = await db().replayPart.findMany({
    where: { replayId, kind: "board_raw" },
    orderBy: [{ run: "asc" }, { seq: "asc" }],
    select: { data: true },
  });
  const lines: string[] = [];
  let left = MAX_UNPACKED;
  let drawn = false;
  for (const p of parts) {
    const text = (await unpack(p.data, { maxOutputLength: left })).toString("utf8");
    left -= text.length;
    for (const line of text.split("\n")) {
      if (!line) continue;
      const [t, what] = JSON.parse(line) as [number, string];
      if (t > durationMs) continue;
      if (what === "s" || what === "+") drawn = true;
      lines.push(line);
    }
  }
  return { drawn, data: await pack(`[${lines.join(",\n")}]`) };
}

/** All of one voice, or null when there is nothing in it or it may not be kept. */
async function soundOf(voiceId: string, durationMs: number) {
  const parts = await db().replayPart.findMany({
    where: { voiceId, kind: "sound_raw" },
    orderBy: [{ run: "asc" }, { seq: "asc" }],
    select: { run: true, seq: true, data: true },
  });
  const runs = new Map<number, Uint8Array[]>();
  for (const p of parts) {
    const run = runs.get(p.run) ?? [];
    runs.set(p.run, run);
    // After a missing piece the rest of that stretch cannot be read safely.
    if (p.seq === run.length) run.push(p.data);
  }
  const packets: Packet[] = [];
  for (const [run, data] of runs)
    for (const p of readPackets(Buffer.concat(data))) packets.push({ t: p.t + run, data: p.data });
  if (packets.length === 0) return null;
  const laid = layOut(packets, durationMs);
  const loud = loudness(laid, durationMs);
  if (!/[1-9]/.test(loud)) return null;
  const data = writeWebm(laid, durationMs);
  const found = await scanUpload(data);
  // No answer from the scanner is not a yes: tried again later.
  if (found.state === "unavailable") throw new Error("scanner_unavailable");
  if (found.state === "infected" || found.state === "too_complex") return null;
  return { data, loud };
}

async function build(r: { id: string; startedAt: Date; endedAt: Date | null; pausedMs: number }) {
  const prisma = db();
  const durationMs = Math.max(
    0,
    (r.endedAt ?? r.startedAt).getTime() - r.startedAt.getTime() - r.pausedMs,
  );
  const board = await boardOf(r.id, durationMs);
  const voices = await prisma.replayVoice.findMany({
    where: { replayId: r.id },
    select: { id: true },
  });
  const sounds = new Map<string, { data: Uint8Array; loud: string }>();
  for (const v of voices) {
    const sound = await soundOf(v.id, durationMs);
    if (sound) sounds.set(v.id, sound);
  }
  if (sounds.size === 0 && !board.drawn) {
    await prisma.lessonReplay.deleteMany({ where: { id: r.id } });
    return "empty";
  }
  await prisma.$transaction(
    async (tx) => {
      // Someone can take their voice out while this runs: only who is still there gets a file.
      const still = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM replay_voice WHERE "replayId" = ${r.id} FOR UPDATE`;
      await tx.replayPart.deleteMany({ where: { replayId: r.id } });
      let total = board.data.length;
      for (const [seq, data] of pieces(board.data).entries())
        await tx.replayPart.create({
          data: {
            id: randomUUID(),
            replayId: r.id,
            kind: "board",
            seq,
            data: new Uint8Array(data),
          },
        });
      for (const { id: voiceId } of still) {
        const sound = sounds.get(voiceId);
        await tx.replayVoice.update({
          where: { id: voiceId },
          data: { sizeBytes: sound?.data.length ?? 0, loud: sound?.loud ?? "" },
        });
        if (!sound) continue;
        total += sound.data.length;
        for (const [seq, data] of pieces(sound.data).entries())
          await tx.replayPart.create({
            data: {
              id: randomUUID(),
              replayId: r.id,
              voiceId,
              kind: "sound",
              seq,
              data: new Uint8Array(data),
            },
          });
      }
      await tx.lessonReplay.update({
        where: { id: r.id },
        data: { state: "ready", durationMs, sizeBytes: total },
      });
    },
    { maxWait: 10_000, timeout: 120_000 },
  );
  await tellPeople(r.id);
  return "ready";
}

/** Outside a class: of those who were there, whoever was not removed since (policy/replay.ts). */
async function whoMayOpen(meetingId: string, authorId: string, userIds: string[]) {
  const out = await db().meetingAttendee.findMany({
    where: { meetingId, userId: { in: userIds }, state: { in: ["removed", "ask", "denied"] } },
    select: { userId: true },
  });
  const people = await db().user.findMany({
    where: {
      id: { in: userIds, notIn: out.flatMap((a) => a.userId ?? []) },
      meetingVisits: { some: { meetingId } },
      blocking: { none: { blockedId: authorId } },
      blockedBy: { none: { blockerId: authorId } },
    },
    select: { id: true },
  });
  return people.map((u) => ({ userId: u.id }));
}

/** The lesson can be opened: told to the class, or to whoever was there, unless it is private. */
async function tellPeople(id: string) {
  const r = await db().lessonReplay.findUnique({
    where: { id },
    select: {
      title: true,
      people: { select: { userId: true } },
      authorId: true,
      sharedAt: true,
      tell: true,
      meeting: {
        select: {
          id: true,
          classroom: {
            select: { members: { where: { state: "active" }, select: { userId: true } } },
          },
        },
      },
    },
  });
  if (!r?.sharedAt || !r.tell) return;
  // Once, also when it is made private and shared again.
  const mine = await db().lessonReplay.updateMany({
    where: { id, tell: true },
    data: { tell: false },
  });
  if (mine.count === 0) return;
  const people =
    r.meeting.classroom?.members ??
    (await whoMayOpen(
      r.meeting.id,
      r.authorId,
      r.people.map((p) => p.userId),
    ));
  await notify(
    people.map((p) => p.userId),
    {
      type: r.meeting.classroom ? "class_post" : "meeting_invite",
      title: `Lesson replay: ${r.title}`,
      href: `/lessons/${id}`,
      actorId: r.authorId,
    },
  );
}
export const tellWhenShared = tellPeople;

/** Builds one lesson, unless somebody else is doing it. What fails is tried again by the jobs. */
export async function buildLesson(id: string, now = new Date()): Promise<string> {
  const prisma = db();
  const claimed = await prisma.lessonReplay.updateMany({
    where: {
      id,
      OR: [
        { state: "ending" },
        { state: "making", beatAt: { lt: new Date(now.getTime() - LEASE_MS) } },
      ],
    },
    data: { state: "making", beatAt: now, tries: { increment: 1 } },
  });
  if (claimed.count === 0) return "busy";
  const r = await prisma.lessonReplay.findUniqueOrThrow({
    where: { id },
    select: { id: true, startedAt: true, endedAt: true, pausedMs: true, tries: true },
  });
  try {
    return await build(r);
  } catch (error) {
    log("error", "replay_build_failed", { replay: id, error: errorText(error) });
    if (r.tries < MAX_TRIES) return "failed";
    await prisma.lessonReplay.updateMany({
      where: { id, state: "making" },
      data: { state: "failed" },
    });
    await prisma.replayPart.deleteMany({ where: { replayId: id } });
    return "failed";
  }
}

/** Once a minute: lessons whose last sound will not come any more, and those that failed before. */
export async function buildLessons(now = new Date()) {
  const due = await db().lessonReplay.findMany({
    where: {
      OR: [
        { state: "ending", endedAt: { lt: new Date(now.getTime() - LATE_SOUND_MS) } },
        { state: "ending", endedAt: null },
        { state: "making", beatAt: { lt: new Date(now.getTime() - LEASE_MS) } },
      ],
    },
    select: { id: true },
    orderBy: { startedAt: "asc" },
    take: 3,
  });
  if (due.length === 0) return null;
  let ready = 0;
  for (const r of due) if ((await buildLesson(r.id, now)) === "ready") ready++;
  return { lessons: ready };
}
