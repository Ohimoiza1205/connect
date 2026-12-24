import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { lockUser } from "../lock-user";

/** Whose photo may be shown at all: an adult whose account is in use (D-092). */
const SHOWN = { status: "active", isMinor: false, photoOff: false } as const;

/**
 * Whether this person (`other`) and the viewer have something in common where the viewer sees
 * their name anyway. Someone the viewer blocked is left out. Someone who blocked the viewer is not:
 * a photo that goes away would tell the viewer about the block (D-063).
 */
const knownTo = (viewer: string): Prisma.UserWhereInput => {
  const withViewer = { some: { userId: viewer } };
  return {
    ...SHOWN,
    blockedBy: { none: { blockerId: viewer } },
    OR: [
      { id: viewer },
      {
        classMemberships: {
          some: {
            state: "active",
            classroom: { members: { some: { userId: viewer, state: "active" } } },
          },
        },
      },
      { conversations: { some: { conversation: { members: withViewer } } } },
      { callsMade: { some: { calleeId: viewer } } },
      { callsReceived: { some: { callerId: viewer } } },
      { hostedMeetings: { some: { invites: withViewer } } },
      { boards: { some: { members: withViewer } } },
      {
        boardMemberships: {
          some: { board: { OR: [{ ownerId: viewer }, { members: withViewer }] } },
        },
      },
    ],
  };
};

/** Who was in a meeting on the same day as the viewer. */
async function metOf(viewer: string, ids: string[]): Promise<string[]> {
  const rows = await db().$queryRaw<{ userId: string }[]>`
    SELECT DISTINCT o."userId" FROM "meeting_visit" me
    JOIN "meeting_visit" o ON o."meetingId" = me."meetingId" AND o."day" = me."day"
    WHERE me."userId" = ${viewer} AND o."userId" = ANY(${ids})`;
  return rows.map((r) => r.userId);
}

/**
 * The photos of these people, as far as the viewer may see them. In a call people are known by
 * their place in it, so that is understood too, for a call that the viewer is in.
 */
export async function photosFor(viewer: string, asked: string[]): Promise<Record<string, string>> {
  const prisma = db();
  const places = await prisma.meetingAttendee.findMany({
    where: {
      id: { in: asked },
      userId: { not: null },
      state: "admitted",
      meeting: { attendees: { some: { userId: viewer, state: "admitted" } } },
    },
    select: { id: true, userId: true },
  });
  const inCall = places.map((p) => p.userId!);
  const met = await metOf(viewer, asked);
  const found = await prisma.profilePhoto.findMany({
    where: {
      OR: [
        { userId: { in: asked }, user: knownTo(viewer) },
        {
          userId: { in: [...inCall, ...met] },
          user: { ...SHOWN, blockedBy: { none: { blockerId: viewer } } },
        },
      ],
    },
    select: { id: true, userId: true },
  });
  const byUser = new Map(found.map((f) => [f.userId, f.id]));
  const out: Record<string, string> = {};
  for (const id of asked) {
    const photo = byUser.get(id) ?? byUser.get(places.find((p) => p.id === id)?.userId ?? "");
    if (photo) out[id] = photo;
  }
  return out;
}

/** The picture itself. Its address is random and was given only to people who may see it. */
export async function photoData(id: string): Promise<Uint8Array | null> {
  const photo = await db().profilePhoto.findFirst({
    where: { id, user: SHOWN },
    select: { data: true },
  });
  return photo?.data ?? null;
}

/** Keep a new photo in place of the one before. Null when this person may not have one. */
export async function keepPhoto(userId: string, made: Uint8Array): Promise<string | null> {
  const id = randomBytes(24).toString("base64url");
  const data = new Uint8Array(made);
  return db().$transaction(async (tx) => {
    // Behind the same lock as staff who take photos away, so that theirs is the last word.
    await lockUser(tx, userId);
    const user = await tx.user.findFirst({ where: { id: userId, ...SHOWN }, select: { id: true } });
    if (!user) return null;
    await tx.profilePhoto.deleteMany({ where: { userId } });
    await tx.profilePhoto.create({ data: { id, userId, data } });
    return id;
  });
}

export async function dropPhoto(userId: string): Promise<boolean> {
  return (await db().profilePhoto.deleteMany({ where: { userId } })).count > 0;
}

// For staff. The account page that shows it writes down every look.

export const hasPhoto = async (userId: string) =>
  (await db().profilePhoto.count({ where: { userId } })) > 0;

export async function photoForStaff(userId: string): Promise<Uint8Array | null> {
  return (await db().profilePhoto.findUnique({ where: { userId } }))?.data ?? null;
}

export async function takePhotoAway(userId: string): Promise<boolean> {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const gone = await tx.profilePhoto.deleteMany({ where: { userId } });
    if (gone.count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { photoOff: true } });
    return true;
  });
}

export async function allowPhoto(userId: string): Promise<void> {
  await db().user.updateMany({ where: { id: userId }, data: { photoOff: false } });
}
