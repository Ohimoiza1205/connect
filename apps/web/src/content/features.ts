/**
 * What Connect is being built to do, for the Features page. Every item here is a plan, not a
 * released feature (LEGAL_REQUIREMENTS section 6: feature claims only for released features).
 * Keep `status` in step with docs/FEATURE_MATRIX.md.
 */
export type FeatureStatus = "Planned" | "In progress" | "Beta" | "Released";

export type ProductArea = {
  id: string;
  name: string;
  summary: string;
  status: FeatureStatus;
  items: string[];
};

export const productAreas: ProductArea[] = [
  {
    id: "meet",
    name: "Connect Meet",
    summary: "Video and audio meetings that start in two clicks, with no time limits.",
    status: "Planned",
    items: [
      "Instant and scheduled meetings, joined by link or code",
      "A check of camera, microphone and speakers before you join",
      "Gallery and speaker views, mute, raise hand and reactions",
      "Screen, window and tab sharing",
      "Waiting room, lock meeting, co-hosts and breakout rooms",
      "Recording that is always visible to everyone in the meeting",
    ],
  },
  {
    id: "classroom",
    name: "Connect Classroom",
    summary: "Classes, materials and assignments, next to the lessons you teach live.",
    status: "Planned",
    items: [
      "Create a class and invite students with a link or class code",
      "Announcements, materials and class discussions",
      "Assignments with deadlines, submissions and late work",
      "Grading with feedback and private comments",
      "A gradebook you can export",
      "Start a class meeting from the class page",
    ],
  },
  {
    id: "whiteboard",
    name: "Connect Whiteboard",
    summary: "Shared boards for drawing and explaining, inside meetings or on their own.",
    status: "Planned",
    items: [
      "Pen, shapes, text and sticky notes, with stylus pressure",
      "Drawing together in real time",
      "Boards that save automatically, with earlier versions",
      "PDF and image import for marking up worksheets",
      "Export as an image or PDF",
    ],
  },
  {
    id: "everyday",
    name: "Everyday essentials",
    summary: "The pieces that tie it together.",
    status: "Planned",
    items: [
      "Sign in with Google or a one-time email code, no password needed",
      "One calendar for meetings, lessons and deadlines",
      "Chat in meetings and direct messages",
      "Files with fair, published storage limits",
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
