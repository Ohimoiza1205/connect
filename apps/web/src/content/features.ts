/**
 * What Connect does, for the Features page. Every item here is built and covered by tests, but
 * Connect is not open to the public yet, and the page says so (LEGAL_REQUIREMENTS section 6:
 * no claims about a released service before release). Keep in step with docs/FEATURE_MATRIX.md.
 */
export type ProductArea = {
  id: string;
  name: string;
  title: string;
  items: string[];
};

export const productAreas: ProductArea[] = [
  {
    id: "meet",
    name: "Meetings",
    title: "Calls that stay out of the way.",
    items: [
      "Instant and scheduled meetings",
      "Calendar invites",
      "Lobby, passcode and co-hosts",
      "Breakout rooms",
      "Screen sharing with drawing",
      "Chat and raised hands",
      "Notes and to-dos",
      "Background blur, in most browsers",
      "Live captions, in some browsers",
      "Recording to your computer",
      "Lesson replay: the whiteboard and what was said",
    ],
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    title: "A board that keeps up with you.",
    items: [
      "Pen, shapes, text and notes",
      "Live pointers with names",
      "Earlier versions",
      "PDFs and pictures",
      "Export to PNG or SVG",
      "Share to view or draw",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    title: "Teach, set work, hand it back.",
    items: [
      "Join with a link or code",
      "Announcements and materials",
      "Homework with due dates",
      "Whiteboard worksheets",
      "Marking on the work itself",
      "Grades and feedback",
      "Private comments",
      "Class meetings",
    ],
  },
  {
    id: "everyday",
    name: "Everything else",
    title: "One account for all of it.",
    items: [
      "Sign in without a password",
      "Messages and one-to-one calls",
      "Calendar and reminders",
      "Search",
      "Page for parents of 12-year-olds",
      "Download or delete your data",
      "Keyboard control",
    ],
  },
];

/** Fair-use limits. The first two are goals until measured; the rest are what the app does now. */
export const fairUseLimits: { resource: string; limit: string }[] = [
  { resource: "People on video in one call", limit: "Goal 50, tested with 10" },
  { resource: "Length of a call", limit: "No limit" },
  { resource: "One uploaded file", limit: "20 MB" },
  { resource: "Uploaded files per person", limit: "500 MB" },
  { resource: "One whiteboard, with its pictures", limit: "50 MB" },
  { resource: "People invited by email in a day", limit: "About 140" },
  { resource: "People in one class", limit: "Goal 200" },
];
