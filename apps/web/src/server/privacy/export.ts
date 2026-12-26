import "server-only";
import { REACTIONS } from "@/lib/reactions";
import { answerText, cleanAnswers, quizOf } from "@/lib/quiz";
import { yjsToElements, type YElement } from "@connect/whiteboard-sync";
import * as Y from "yjs";
import { pushService } from "../push/endpoint";
import { db } from "../db";
import type { ZipEntry } from "./zip";

/**
 * "Download my data" (PRIV-03, D-036): everything Connect holds about one person, as JSON plus
 * their original files and whiteboards. Reports other people made about this person are left
 * out, as they would expose the reporter; staff can answer a formal request for them.
 */

const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value, null, 2) + "\n");

/** A whiteboard as an Excalidraw file, which Excalidraw (and Connect's import) can open. */
export function boardFile(state: Uint8Array | null): Uint8Array {
  const doc = new Y.Doc();
  if (state) Y.applyUpdate(doc, state);
  const elements = yjsToElements(doc.getArray<YElement>("elements"));
  const files = Object.fromEntries(doc.getMap("assets").entries());
  doc.destroy();
  return json({ type: "excalidraw", version: 2, source: "Connect", elements, appState: {}, files });
}

export const README = `Your Connect data

This archive holds the data Connect keeps about you, as of the date in account.json.

account.json         Your profile, sign-in sessions, policies you accepted, settings and blocks.
notes.json           Notes you wrote in meetings, plans of meetings you host, your to-dos, and
                     the days you were in each meeting.
meetings.json        Meetings you host or were invited to or joined, your booking page,
                     recordings you made, and polls and questions in calls.
classes.json         Your classes, posts, comments and materials you added.
assignments.json     Assignments you set, and your own work, grades and private comments.
lessons.json         Lesson replays you kept, your voice and words in lesson replays, and moments
                     you marked.
messages.json        Your conversations, including the other person's messages to you.
notifications.json   Your notifications from the last 90 days.
reports.json         Reports and feedback you sent to Connect staff, and answers to feedback.
boards/              Your whiteboards as .excalidraw files (open them at excalidraw.com or
                     import them into Connect).
voices/              Your voice in lesson replays, one sound file for each lesson.
photo.webp           Your profile photo, if you added one.
files/               Files you uploaded, as you uploaded them.

Recordings are not here: Connect never stores them. They are on the computer that made them.
In a lesson replay, the voices of other people are theirs and are not here.
`;

/** One entry at a time: whiteboards and files are read only when their turn comes. */
export async function* exportEntries(userId: string): AsyncGenerator<ZipEntry> {
  const prisma = db();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      birthDate: true,
      status: true,
      isMinor: true,
      timeZone: true,
      language: true,
      createdAt: true,
      onboardedAt: true,
      deletionRequestedAt: true,
      tipsOff: true,
      calendarTokenHash: true,
      sessions: {
        select: {
          createdAt: true,
          expiresAt: true,
          userAgent: true,
          ipAddress: true,
          pushSubscriptions: { select: { endpoint: true, createdAt: true } },
        },
      },
      accounts: { select: { providerId: true, createdAt: true } },
      policyAcceptances: { select: { policy: true, version: true, acceptedAt: true } },
      guardianRequests: {
        select: {
          guardianEmail: true,
          createdAt: true,
          decision: true,
          decidedAt: true,
          agreedTo: true,
          seenAt: true,
          closedAt: true,
        },
      },
      tipDismissals: { select: { tipId: true, at: true } },
      notificationPrefs: { select: { type: true, email: true } },
      blocking: { select: { blocked: { select: { name: true } }, createdAt: true } },
    },
  });

  const bookingPage = await prisma.bookingPage.findUnique({
    where: { userId },
    select: {
      title: true,
      code: true,
      durationMin: true,
      breakMin: true,
      noticeHours: true,
      daysAhead: true,
      hours: true,
      timeZone: true,
      open: true,
    },
  });
  const [hosted, invited, attended, recordings, calls] = await Promise.all([
    prisma.meeting.findMany({
      where: { hostId: userId },
      select: {
        title: true,
        code: true,
        kind: true,
        startsAt: true,
        durationMin: true,
        timeZone: true,
        recurrence: true,
        status: true,
        lobby: true,
        allowGuests: true,
        createdAt: true,
        // Addresses the host typed. People picked by name keep their address to themselves.
        invites: { where: { byName: false }, select: { email: true } },
        attendees: { select: { displayName: true, role: true, state: true, createdAt: true } },
      },
    }),
    prisma.meetingInvite.findMany({
      where: { OR: [{ userId }, { email: user.email }] },
      select: {
        meeting: { select: { title: true, code: true, startsAt: true } },
        // The dates they said they cannot come on; no day stands for every date.
        absences: { select: { day: true, createdAt: true } },
      },
    }),
    prisma.meetingAttendee.findMany({
      where: { userId },
      select: {
        displayName: true,
        role: true,
        state: true,
        createdAt: true,
        meeting: { select: { title: true, code: true } },
      },
    }),
    prisma.meetingRecording.findMany({
      where: { userId },
      select: { startedAt: true, endedAt: true, meeting: { select: { title: true } } },
    }),
    prisma.directCall.findMany({
      where: { OR: [{ callerId: userId }, { calleeId: userId }] },
      select: {
        state: true,
        createdAt: true,
        answeredAt: true,
        caller: { select: { name: true } },
        callee: { select: { name: true } },
      },
    }),
  ]);

  const [memberships, posts, comments, materials, removedFrom] = await Promise.all([
    prisma.classMember.findMany({
      where: { userId },
      select: {
        role: true,
        state: true,
        createdAt: true,
        classroom: { select: { name: true, section: true } },
      },
    }),
    prisma.classPost.findMany({
      where: { authorId: userId },
      select: {
        body: true,
        createdAt: true,
        sendAt: true,
        classroom: { select: { name: true } },
      },
    }),
    prisma.classComment.findMany({
      where: { authorId: userId },
      select: {
        body: true,
        createdAt: true,
        post: { select: { classroom: { select: { name: true } } } },
      },
    }),
    prisma.classMaterial.findMany({
      where: { authorId: userId },
      select: {
        title: true,
        description: true,
        kind: true,
        url: true,
        createdAt: true,
        file: { select: { name: true } },
        classroom: { select: { name: true } },
      },
    }),
    prisma.classRemoval.findMany({
      where: { userId },
      select: { removedAt: true, classroom: { select: { name: true } } },
    }),
  ]);

  const [assignmentsSet, submissions] = await Promise.all([
    prisma.assignment.findMany({
      where: { authorId: userId },
      select: {
        title: true,
        instructions: true,
        points: true,
        dueAt: true,
        publishAt: true,
        topic: true,
        quiz: true,
        rubric: true,
        createdAt: true,
        classroom: { select: { name: true } },
      },
    }),
    prisma.submission.findMany({
      where: { studentId: userId },
      select: {
        state: true,
        text: true,
        turnedInAt: true,
        late: true,
        // The student sees only what was returned to them, never a teacher's draft grade.
        returnedGrade: true,
        returnedFeedback: true,
        returnedAt: true,
        // A quiz with its questions as they were asked: what is right stays with the teacher.
        answers: true,
        given: { select: { at: true, grade: true, feedback: true }, orderBy: { at: "asc" } },
        assignment: {
          select: { title: true, points: true, quiz: true, classroom: { select: { name: true } } },
        },
        items: {
          select: {
            kind: true,
            title: true,
            url: true,
            file: { select: { name: true } },
            // What teachers wrote on it and gave back. Their unfinished notes are not here.
            marks: { select: { returned: true } },
          },
        },
        comments: {
          select: { body: true, createdAt: true, author: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  const savedComments = await prisma.savedComment.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { text: true, createdAt: true },
  });

  const conversations = await prisma.conversation.findMany({
    where: { members: { some: { userId } } },
    select: {
      createdAt: true,
      members: { select: { user: { select: { id: true, name: true } } } },
      messages: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: {
          body: true,
          createdAt: true,
          author: { select: { id: true, name: true } },
          file: { select: { name: true } },
          replyTo: { select: { body: true } },
          reactions: { select: { userId: true, emoji: true } },
        },
      },
      later: { where: { authorId: userId }, select: { body: true, sendAt: true } },
    },
  });

  const [notifications, reports, boards, files, feedback] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { type: true, title: true, body: true, href: true, createdAt: true, readAt: true },
    }),
    prisma.userReport.findMany({
      where: { reporterId: userId },
      select: {
        reason: true,
        details: true,
        excerpt: true,
        status: true,
        createdAt: true,
        target: { select: { name: true } },
      },
    }),
    prisma.board.findMany({
      where: { ownerId: userId },
      select: { id: true, title: true, createdAt: true, editedAt: true },
    }),
    prisma.storedFile.findMany({
      where: { ownerId: userId },
      select: { id: true, name: true, mime: true, sizeBytes: true, createdAt: true, scan: true },
    }),
    prisma.feedback.findMany({
      where: { userId },
      select: { kind: true, text: true, page: true, browser: true, createdAt: true, answer: true },
    }),
  ]);

  const inMeeting = { select: { day: true, meeting: { select: { title: true } } } } as const;
  const [plans, meetingNotes, todos] = await Promise.all([
    prisma.meetingDay.findMany({
      where: { meeting: { hostId: userId }, plan: { not: "" } },
      select: { day: true, plan: true, meeting: { select: { title: true } } },
    }),
    prisma.meetingNote.findMany({
      where: { authorId: userId },
      select: { text: true, createdAt: true, day: inMeeting },
    }),
    prisma.meetingTodo.findMany({
      where: { OR: [{ ownerId: userId }, { giverId: userId }] },
      select: {
        text: true,
        dueOn: true,
        doneAt: true,
        declinedAt: true,
        createdAt: true,
        owner: { select: { name: true } },
        giver: { select: { name: true } },
        day: inMeeting,
      },
    }),
  ]);

  // An answer to an anonymous poll is kept without the person, so it cannot be found for them.
  const [pollsAsked, pollAnswers, questionsAsked] = await Promise.all([
    prisma.meetingPoll.findMany({
      where: { authorId: userId },
      select: {
        day: true,
        question: true,
        options: true,
        correct: true,
        meeting: { select: { title: true } },
      },
    }),
    prisma.meetingPollVote.findMany({
      where: { userId },
      select: { choices: true, poll: { select: { day: true, question: true, options: true } } },
    }),
    prisma.meetingQuestion.findMany({
      where: { authorId: userId },
      select: { day: true, text: true, createdAt: true, meeting: { select: { title: true } } },
    }),
  ]);

  const [lessonsKept, voices, moments, lessonsAttended] = await Promise.all([
    prisma.lessonReplay.findMany({
      where: { authorId: userId },
      select: { title: true, startedAt: true, durationMs: true, sharedAt: true },
    }),
    prisma.replayVoice.findMany({
      where: { userId },
      select: {
        id: true,
        agreedAt: true,
        words: true,
        replay: { select: { title: true, startedAt: true, state: true } },
      },
    }),
    prisma.replayMark.findMany({
      where: { userId },
      select: { atMs: true, note: true, createdAt: true, replay: { select: { title: true } } },
    }),
    prisma.replayPerson.findMany({
      where: { userId },
      select: { replay: { select: { title: true, startedAt: true } } },
    }),
  ]);

  const now = new Date();
  const { calendarTokenHash, sessions, ...profile } = user;
  const visits = await prisma.meetingVisit.findMany({
    where: { userId },
    orderBy: { day: "desc" },
    select: { day: true, meeting: { select: { title: true } } },
  });
  const callTimes = await prisma.callStay.findMany({
    where: { userId },
    orderBy: { joinedAt: "desc" },
    select: {
      role: true,
      joinedAt: true,
      leftAt: true,
      device: true,
      browser: true,
      lost: true,
      weakSec: true,
    },
  });
  yield* [
    { path: "README.txt", data: new TextEncoder().encode(README) },
    {
      path: "account.json",
      data: json({
        exportedAt: now,
        ...profile,
        // The address itself would let its reader send alerts, so only whose service it is.
        sessions: sessions.map(({ pushSubscriptions, ...s }) => ({
          ...s,
          callAlerts: pushSubscriptions.map((p) => ({
            service: pushService(p.endpoint) ?? "other",
            since: p.createdAt,
          })),
        })),
        calendarFeed: calendarTokenHash ? "on (the secret address is not stored readably)" : "off",
      }),
    },
    {
      path: "meetings.json",
      data: json({
        hosted,
        invitedTo: invited.map((i) => i.meeting),
        joined: attended,
        recordingsYouMade: recordings,
        calls,
        timesInCalls: callTimes.map(({ lost, weakSec, ...t }) => ({
          ...t,
          connectionBroke: lost,
          secondsOfWeakConnection: weakSec,
        })),
        yourBookingPage: bookingPage,
        pollsYouAsked: pollsAsked,
        pollsYouAnswered: pollAnswers.map((v) => ({
          day: v.poll.day,
          question: v.poll.question,
          answer: v.choices.map((c) => v.poll.options[c]),
        })),
        questionsYouAsked: questionsAsked,
      }),
    },
    {
      path: "notes.json",
      data: json({ plans, notes: meetingNotes, todos, daysYouWereThere: visits }),
    },
    { path: "classes.json", data: json({ memberships, posts, comments, materials, removedFrom }) },
    {
      path: "assignments.json",
      data: json({
        assignmentsYouSet: assignmentsSet,
        commentsYouSaved: savedComments,
        yourWork: submissions.map(({ answers, assignment: { quiz, ...assignment }, ...s }) => {
          const questions = quizOf(quiz)?.questions;
          const given = questions ? cleanAnswers({ questions }, answers) : {};
          return {
            ...s,
            assignment,
            quizAnswers: questions?.map((q) => ({
              question: q.text,
              yourAnswer: answerText(q, given[q.id]),
            })),
          };
        }),
      }),
    },
    {
      path: "lessons.json",
      data: json({
        lessonsYouKept: lessonsKept,
        lessonsYouWereIn: lessonsAttended.map((l) => l.replay),
        yourVoice: voices.map(({ words, agreedAt, replay }) => ({
          lesson: replay.title,
          startedAt: replay.startedAt,
          youSaidYesAt: agreedAt,
          words,
        })),
        momentsYouMarked: moments,
      }),
    },
    {
      path: "messages.json",
      data: json(
        conversations.map((c) => ({
          with: c.members.filter((m) => m.user.id !== userId).map((m) => m.user.name),
          startedAt: c.createdAt,
          messages: c.messages.map((m) => ({
            from: m.author.id === userId ? "You" : m.author.name,
            at: m.createdAt,
            text: m.body,
            file: m.file?.name ?? null,
            answers: m.replyTo?.body ?? undefined,
            yourReaction: REACTIONS[m.reactions.find((r) => r.userId === userId)?.emoji ?? -1]?.[0],
          })),
          waitingToBeSent: c.later,
        })),
      ),
    },
    { path: "notifications.json", data: json(notifications) },
    { path: "reports.json", data: json({ reports, feedback }) },
  ];
  const photo = await prisma.profilePhoto.findUnique({ where: { userId } });
  if (photo) yield { path: "photo.webp", data: photo.data, modified: photo.createdAt };
  for (const v of voices) {
    if (v.replay.state !== "ready") continue;
    const parts = await prisma.replayPart.findMany({
      where: { voiceId: v.id, kind: "sound" },
      orderBy: { seq: "asc" },
      select: { data: true },
    });
    if (parts.length === 0) continue;
    const day = v.replay.startedAt.toISOString().slice(0, 10);
    yield {
      path: `voices/${v.replay.title || "Lesson"} ${day}.webm`,
      data: Buffer.concat(parts.map((p) => p.data)),
      modified: v.replay.startedAt,
    };
  }
  for (const b of boards) {
    const drawing = await prisma.board.findUnique({
      where: { id: b.id },
      select: { state: true },
    });
    if (!drawing) continue;
    yield {
      path: `boards/${b.title || "Untitled board"}.excalidraw`,
      data: boardFile(drawing.state),
      modified: b.editedAt ?? b.createdAt,
    };
  }
  for (const f of files) {
    // Listed in the data, but the virus itself is not handed out.
    if (f.scan === "infected") continue;
    const blob = await prisma.fileBlob.findUnique({ where: { fileId: f.id } });
    if (blob) yield { path: `files/${f.name}`, data: blob.data, modified: f.createdAt };
  }
}
