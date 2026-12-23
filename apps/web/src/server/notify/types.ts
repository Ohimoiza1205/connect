/**
 * Notification types (NOT-01, NOT-02). Each has a label for settings and whether email is on
 * when the person has not chosen. group and only say where it stands in Settings and for whom.
 * Kept free of server imports so pages and tests can use it.
 */
export const NOTIFICATION_TYPES = {
  message: { label: "New messages", email: true, group: "people" },
  missed_call: { label: "Missed calls", email: true, group: "people" },
  meeting_invite: { label: "Meeting invitations and changes", email: false, group: "meetings" },
  meeting_waiting: {
    label: "Someone waiting to join your meeting",
    email: false,
    group: "meetings",
  },
  meeting_reminder: { label: "Reminders before meetings", email: true, group: "meetings" },
  class_live: { label: "A class meeting has started", email: false, group: "classes" },
  class_post: { label: "Class announcements", email: false, group: "classes" },
  class_request: {
    label: "Requests to join your classes",
    email: true,
    group: "classes",
    only: "teacher",
  },
  class_place: {
    label: "Answers to your requests to join a class",
    email: true,
    group: "classes",
    only: "student",
  },
  assignment_new: { label: "New assignments", email: true, group: "classes", only: "student" },
  deadline_reminder: {
    label: "Reminders before work is due",
    email: true,
    group: "classes",
    only: "student",
  },
  work_returned: {
    label: "Graded work returned to you",
    email: true,
    group: "classes",
    only: "student",
  },
  work_turned_in: {
    label: "Work turned in by students",
    email: false,
    group: "classes",
    only: "teacher",
  },
  private_comment: { label: "Private comments on work", email: true, group: "classes" },
} as const satisfies Record<
  string,
  {
    label: string;
    email: boolean;
    group: "people" | "meetings" | "classes";
    only?: "teacher" | "student";
  }
>;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;

export function isNotificationType(t: string): t is NotificationType {
  return Object.hasOwn(NOTIFICATION_TYPES, t);
}

/** Whether email is on for a type, given the person's saved choices. */
export function emailOn(type: NotificationType, saved: { type: string; email: boolean }[]) {
  return saved.find((s) => s.type === type)?.email ?? NOTIFICATION_TYPES[type].email;
}
