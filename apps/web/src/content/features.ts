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
    title: "Video meetings that just work.",
    summary:
      "Start one now or schedule it for later. Anyone with the link can join from a browser.",
    items: [
      "Instant and scheduled meetings with calendar invites",
      "Camera, microphone and speaker check before you join",
      "Lobby, optional passcode, co-hosts and breakout rooms",
      "Screen, window and tab sharing with sound, plus mark-up",
      "Captions made on your device, and recording everyone can see",
      "Background blur and noise suppression",
    ],
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    title: "A board for every idea.",
    summary: "Draw together during a meeting or on your own. Every board saves as you go.",
    items: [
      "Pen, shapes, text and sticky notes, with stylus pressure",
      "Drawing together in real time",
      "Saved automatically, with earlier versions",
      "PDF and image import for marking up worksheets",
      "Export as PNG or SVG",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    title: "The whole class in one place.",
    summary: "Lessons, materials, homework and grades, next to the call you teach in.",
    items: [
      "Classes joined by link or class code",
      "Announcements, materials and comments",
      "Assignments with deadlines and hand-ins",
      "Feedback, private comments and grades",
      "Grades export to a spreadsheet",
      "A class call that is always one click away",
    ],
  },
  {
    id: "everyday",
    name: "Everyday",
    title: "The pieces that tie it together.",
    summary: "One account for everything, with nothing to install.",
    items: [
      "Sign in with a one-time email code, no password needed",
      "Messages with classmates and colleagues",
      "Notifications, reminders and one calendar",
      "Download all your data, or delete your account",
      "Keyboard and screen reader support throughout",
    ],
  },
];

/** Proposed fair-use limits (docs/FEATURE_MATRIX.md). Shown as proposals until measured. */
export const fairUseLimits: { resource: string; limit: string }[] = [
  { resource: "People per meeting", limit: "50 with video during beta" },
  { resource: "Meeting length", limit: "No limit" },
  { resource: "Personal file storage", limit: "5 GB per person during beta" },
  { resource: "Upload size", limit: "100 MB per file" },
  { resource: "Class size", limit: "200 members" },
];
