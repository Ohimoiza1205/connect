import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { endMeeting, type MeetingWithInvites } from "./attendees";
import { mediaToken } from "./media";
import { roomName } from "./rules";

/** What the pretend student is called, everywhere. Nobody may take them for a person. */
export const STUDENT_NAME = "Practice student";

const placeIn = (meetingId: string) =>
  db().meetingAttendee.findFirst({
    where: { meetingId, userId: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, state: true },
  });

/** The practice student asks to join, the way a guest with the link does. */
export async function studentKnocks(meetingId: string): Promise<void> {
  const place = await placeIn(meetingId);
  if (place) {
    await db().meetingAttendee.update({ where: { id: place.id }, data: { state: "waiting" } });
    return;
  }
  await db().meetingAttendee.create({
    data: {
      id: randomUUID(),
      meetingId,
      displayName: STUDENT_NAME,
      role: "guest",
      state: "waiting",
    },
  });
}

export type StudentPass =
  { state: "waiting" | "gone" } | { state: "admitted"; url: string; token: string };

/** A pass for the student's picture and sound, once the host has let them in. */
export async function studentPass(meetingId: string): Promise<StudentPass> {
  const place = await placeIn(meetingId);
  if (place?.state === "waiting") return { state: "waiting" };
  if (place?.state !== "admitted") return { state: "gone" };
  const media = await mediaToken({
    room: roomName(meetingId, null),
    attendeeId: place.id,
    name: STUDENT_NAME,
    role: "guest",
    colourOf: place.id,
    sources: { camera: true, microphone: true, screen: false },
  });
  return media ? { state: "admitted", ...media } : { state: "gone" };
}

export async function endPractice(meeting: MeetingWithInvites) {
  if (meeting.status === "scheduled") await endMeeting(meeting);
}
