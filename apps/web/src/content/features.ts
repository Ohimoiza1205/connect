/**
 * What Connect does, for the Features page. Every item here is built and covered by tests, but
 * Connect is not open to the public yet, and the page says so (LEGAL_REQUIREMENTS section 6:
 * no claims about a released service before release). Keep in step with docs/FEATURE_MATRIX.md.
 */
export type ProductArea = {
  id: string;
  name: string;
  title: string;
  summary: string;
  items: string[];
};

export const productAreas: ProductArea[] = [
  {
    id: "meet",
    name: "Meetings",
    title: "Calls that stay out of the way.",
    summary: "Start now or plan one for later. Anyone with the link can join from a browser.",
    items: [
      "Instant and scheduled meetings, with calendar invites",
      "Camera and microphone check before you join",
      "A lobby, optional passcode, and co-hosts",
      "Share a screen, window or tab from a computer, and draw on it",
      "Raise a hand, chat, and speaker or gallery view",
      "Background blur and live captions, in browsers that support them",
      "Recording by the host on their own computer, with a notice everyone sees",
    ],
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    title: "A board that keeps up with you.",
    summary: "Draw together during a call or on your own. It saves as you go.",
    items: [
      "Pen, shapes, text and sticky notes, with stylus support",
      "Everyone's pointer, with their name",
      "Recent versions, ready to restore",
      "Worksheets and pictures to write on, from PDF or image",
      "Save as PNG or SVG",
      "Share to view or to draw, person by person",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    title: "Teach, set work, hand it back.",
    summary: "Lessons, materials, homework and grades, beside the call you teach in.",
    items: [
      "Students join with a link or class code",
      "Announcements, materials and comments",
      "Assignments with due dates, files, links and whiteboards",
      "Points, written feedback and private comments",
      "A gradebook you can export to a spreadsheet",
      "A class call that is always one click away",
    ],
  },
  {
    id: "everyday",
    name: "Everything else",
    title: "The parts you stop noticing.",
    summary: "One account for all of it, with nothing to install.",
    items: [
      "Sign in with a one-time email code, no password",
      "Messages with classmates and colleagues",
      "Notifications, reminders and one calendar",
      "Download all your data, or delete your account",
      "Keyboard and screen reader support throughout",
    ],
  },
];

/** Fair-use limits. The first two are goals until measured; the rest are what the app does now. */
export const fairUseLimits: { resource: string; limit: string }[] = [
  { resource: "People on video in one call", limit: "Aiming for 50. Tested with 10 so far" },
  { resource: "Length of a call", limit: "No limit" },
  { resource: "One uploaded file", limit: "20 MB" },
  { resource: "Uploaded files per person", limit: "500 MB" },
  { resource: "People in one class", limit: "Aiming for 200" },
];
