/**
 * Notification types (NOT-01, NOT-02). Each has a label for settings and whether email is on
 * when the person has not chosen. Kept free of server imports so pages and tests can use it.
 */
export const NOTIFICATION_TYPES = {
  message: { label: "New direct messages", email: true },
  missed_call: { label: "Missed calls", email: false },
  meeting_invite: { label: "Meeting invitations and changes", email: false },
  meeting_waiting: { label: "Someone waiting to join your meeting", email: false },
  meeting_reminder: { label: "Reminders before meetings", email: true },
  class_live: { label: "A class meeting has started", email: false },
  class_post: { label: "Class announcements", email: false },
  class_request: { label: "Requests to join your classes", email: true },
  class_place: { label: "Answers to your requests to join a class", email: true },
  assignment_new: { label: "New assignments", email: true },
  deadline_reminder: { label: "Reminders before work is due", email: true },
  work_returned: { label: "Graded work returned to you", email: true },
  work_turned_in: { label: "Work turned in by students", email: false },
  private_comment: { label: "Private comments on work", email: true },
} as const;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;

export function isNotificationType(t: string): t is NotificationType {
  return Object.hasOwn(NOTIFICATION_TYPES, t);
}

/** Whether email is on for a type, given the person's saved choices. */
export function emailOn(type: NotificationType, saved: { type: string; email: boolean }[]) {
  return saved.find((s) => s.type === type)?.email ?? NOTIFICATION_TYPES[type].email;
}
