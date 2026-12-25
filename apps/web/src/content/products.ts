import type { ShotName } from "@/components/site/footage-list";

/**
 * The four products on the public website. Everything said here is built and covered by tests; keep
 * it in step with docs/FEATURE_MATRIX.md. Names and facts, no slogans (D-097).
 */
export type Product = {
  slug: "meetings" | "whiteboard" | "classroom" | "messages";
  name: string;
  /** A few words for the menu. */
  short: string;
  /** One line under the name. */
  line: string;
  hero: ShotName;
  /** What else to show, each with a name and at most one line. */
  shows: { shot: ShotName; name: string; text: string }[];
  /** Everything it does, as a list. */
  items: string[];
};

export const products: Product[] = [
  {
    slug: "meetings",
    name: "Meetings",
    short: "Video calls and booking",
    line: "Video calls in the browser, with a whiteboard, captions and breakout rooms.",
    hero: "call",
    shows: [
      { shot: "board", name: "Whiteboard in the call", text: "Everyone draws at the same time." },
      { shot: "vote", name: "Votes", text: "On sticky notes, with a shared result." },
      { shot: "replay", name: "Lesson replay", text: "Go back to any moment of the lesson." },
    ],
    items: [
      "Instant and scheduled meetings",
      "Repeating meetings",
      "Calendar invites",
      "Booking page",
      "Lobby, passcode and co-hosts",
      "Breakout rooms",
      "Screen sharing with drawing",
      "Polls, questions and a timer",
      "Chat, reactions and raised hands",
      "Notes and to-dos",
      "Background blur, in most browsers",
      "Live captions, in some browsers",
      "Recording to your computer",
      "Lesson replay: the board and the teacher's voice",
      "Guests join without an account",
    ],
  },
  {
    slug: "whiteboard",
    name: "Whiteboard",
    short: "Draw and plan together",
    line: "One board for the whole group, in a call or on its own.",
    hero: "board",
    shows: [
      { shot: "lessons", name: "Ready-made lessons", text: "12 in math and physics." },
      { shot: "quiz", name: "Practice questions", text: "New numbers every time." },
      { shot: "graph", name: "Graphs with sliders", text: "Move a letter, watch the curve." },
      { shot: "tidy", name: "Clean shapes", text: "Rough lines become neat ones." },
      { shot: "maths", name: "Formulas", text: "Type it, place it on the board." },
      { shot: "flow", name: "Flowcharts", text: "Typed as steps, drawn for you." },
      { shot: "mind", name: "Mind maps", text: "Drawn from a typed list." },
      { shot: "templates", name: "16 templates", text: "From lesson plan to SWOT." },
      { shot: "present", name: "Presenting", text: "Show the board slide by slide." },
    ],
    items: [
      "Pen, shapes, text and notes",
      "Live pointers with names",
      "Clean shapes from rough lines",
      "12 ready-made lessons",
      "Practice questions on 12 topics",
      "Formulas and graphs with sliders",
      "24 diagrams",
      "Ruler and protractor",
      "Calculator",
      "Mind maps and flowcharts from text",
      "16 templates",
      "Votes and a shared timer",
      "Slides and presenting",
      "Video recording of the board",
      "Several pages",
      "Earlier versions",
      "PDFs and pictures",
      "Export to PNG or SVG",
      "Share to view or draw",
    ],
  },
  {
    slug: "classroom",
    name: "Classroom",
    short: "Classes, assignments, grades",
    line: "Classes, assignments and grades, with the lesson one click away.",
    hero: "classroom",
    shows: [
      { shot: "lessons", name: "Ready-made lessons", text: "12 in math and physics." },
      { shot: "marking", name: "Grading", text: "Write on the work itself." },
      { shot: "replay", name: "Lesson replay", text: "The board and the voice, from any moment." },
      { shot: "gradebook", name: "Gradebook", text: "Every grade in one table." },
    ],
    items: [
      "Join with a link or code",
      "Announcements and materials",
      "Assignments with due dates",
      "Quizzes",
      "Grading tables",
      "Whiteboard worksheets",
      "Lesson replay",
      "Grading on the work itself",
      "Grades and feedback",
      "Private comments",
      "Class meetings",
      "Posts and assignments for later",
      "Grades as a spreadsheet file",
    ],
  },
  {
    slug: "messages",
    name: "Messages and calendar",
    short: "Conversations and schedule",
    line: "Conversations, meetings and due dates in one place.",
    hero: "messages",
    shows: [
      { shot: "calendar", name: "Calendar", text: "Meetings and due dates by week." },
      { shot: "home", name: "Home", text: "What is next, and one button to join." },
    ],
    items: [
      "One-to-one messages",
      "Voice messages",
      "Send later",
      "One-to-one calls",
      "Week calendar",
      "Reminders",
      "Search",
      "Blocking and reporting",
    ],
  },
];

export const productBySlug = (slug: string) => products.find((p) => p.slug === slug);
