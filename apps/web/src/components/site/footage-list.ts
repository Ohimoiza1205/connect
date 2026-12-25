/**
 * The product as it is: every film and picture here is a recording of the running app, made with
 * made-up people (see docs/MEDIA_CREDITS.md for the faces). Films have no sound. When a screen in
 * the app changes, its recording is made again.
 */
export type Shot = {
  /** File name in public/media/app. */
  id: string;
  /** What it shows, for anyone who cannot see it. */
  alt: string;
  /** A picture only, no film. */
  still?: true;
};

export const shots = {
  call: { id: "call", alt: "Six people join a video call one by one" },
  board: {
    id: "board",
    alt: "Six people in a call draw one solar system together on a whiteboard",
  },
  lessons: { id: "lessons", alt: "A ready-made lesson on projectiles, slide by slide" },
  quiz: { id: "quiz", alt: "Questions on electric circuits, with answers uncovered one by one" },
  graph: { id: "graph", alt: "A wave changes on the whiteboard as two sliders move" },
  flow: { id: "flow", alt: "Typed steps become a flowchart" },
  tidy: { id: "tidy", alt: "Rough lines turn into a neat house" },
  maths: { id: "maths", alt: "A typed formula and a graph land on the whiteboard" },
  mind: { id: "mind", alt: "A typed list becomes a mind map" },
  vote: { id: "vote", alt: "Six people vote on sticky notes" },
  replay: { id: "replay", alt: "A lesson on the whiteboard is played back and forth" },
  templates: { id: "templates", alt: "Ready-made layouts on the whiteboard, one after another" },
  present: { id: "present", alt: "Parts of a whiteboard shown full screen, one after another" },
  classroom: {
    id: "classroom",
    alt: "A class page with the next meeting, what is due and the latest posts",
    still: true,
  },
  marking: { id: "marking", alt: "A teacher grading a student's assignment", still: true },
  gradebook: { id: "gradebook", alt: "The grades of a class in a table", still: true },
  messages: {
    id: "messages",
    alt: "A conversation between two people, with the list of conversations beside it",
    still: true,
  },
  calendar: {
    id: "calendar",
    alt: "A week in the calendar with meetings and due dates",
    still: true,
  },
  home: { id: "home", alt: "The Home page with the next meeting and the day", still: true },
} satisfies Record<string, Shot>;

export type ShotName = keyof typeof shots;
