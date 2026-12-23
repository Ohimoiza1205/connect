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
    summary: "Start now or plan one for later. Guests join from a browser, with a link.",
    items: [
      "Start now or schedule",
      "Calendar invites",
      "Repeating calls, with single dates you can move",
      "Ring one person, and leave a note if they miss it",
      "Lobby, passcode and co-hosts",
      "Who is not here yet, and who said they can\u2019t come",
      "Back in by itself after a lost connection",
      "Breakout rooms",
      "Screen sharing, with drawing on top",
      "Chat and raised hands",
      "A plan, notes and to-dos that stay",
      "Background blur, in most browsers",
      "Live captions, in some browsers",
      "Recording, kept on your own computer",
    ],
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    title: "A board that keeps up with you.",
    summary: "Draw together during a call or on your own. It saves as you go.",
    items: [
      "Pen, shapes, text and notes",
      "Everyone's pointer, with their name",
      "Hand the pen to one person while the rest watch",
      "Earlier versions, ready to restore",
      "PDFs and pictures to write on, locked in place",
      "Save as PNG or SVG",
      "Share to view or to draw",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    title: "Teach, set work, hand it back.",
    summary: "Lessons, materials, homework and grades, beside the call you teach in.",
    items: [
      "Join with a link or class code",
      "Announcements and materials",
      "Homework with due dates, given out when you are ready",
      "Whiteboards as homework, with a copy for each student to write on",
      "A worked example, written again step by step",
      "Tick and write on handed-in work",
      "Points and written feedback",
      "Private comments",
      "Grades as a spreadsheet",
      "A standing class call, and a notice when it starts",
      "The lesson's whiteboard as a picture for the class",
    ],
  },
  {
    id: "everyday",
    name: "Everything else",
    title: "The parts you stop noticing.",
    summary: "One account for all of it, with nothing to install.",
    items: [
      "Sign in without a password",
      "Messages",
      "Reminders and one calendar",
      "Call alerts while Connect is closed, in most browsers",
      "One search for everything you have",
      "Download your data",
      "Delete your account",
      "A page for parents of 12-year-olds",
      "Keyboard control",
    ],
  },
];

/** Fair-use limits. The first two are goals until measured; the rest are what the app does now. */
export const fairUseLimits: { resource: string; limit: string }[] = [
  { resource: "People on video in one call", limit: "Aiming for 50. Tested with 10 so far" },
  { resource: "Length of a call", limit: "No limit" },
  { resource: "One uploaded file", limit: "20 MB" },
  { resource: "Uploaded files per person", limit: "500 MB" },
  { resource: "One whiteboard, with its pictures", limit: "50 MB" },
  { resource: "People invited by email in a day", limit: "About 140, or share the link" },
  { resource: "People in one class", limit: "Aiming for 200" },
];
