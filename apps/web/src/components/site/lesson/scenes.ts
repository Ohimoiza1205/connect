import { clips, type Clip } from "../media";

/** Three conversations around the same circle. The people change, the drawing stays. */
export type SceneId = "family" | "team" | "class";

export type Scene = {
  id: SceneId;
  tab: string;
  call: string;
  people: Clip[];
  /** Shorter names for small tiles. */
  short?: string[];
  /** Who draws with the visitor. */
  guest: string;
  board: string;
  note: string[];
  /** Words written in the quarters, clockwise from the top right. */
  labels?: string[];
};

export const scenes: Record<SceneId, Scene> = {
  family: {
    id: "family",
    tab: "Family",
    call: "Homework with Grandma",
    people: [clips.family, clips.sam, clips.ana],
    short: ["Grandma"],
    guest: "Sam",
    board: "Shade three quarters",
    note: ["Think of it", "as cake!"],
  },
  team: {
    id: "team",
    tab: "Team",
    call: "Monday planning",
    people: [clips.host, clips.lena, clips.leo],
    guest: "Mei",
    board: "Which ones do we keep?",
    note: ["Fewer is", "fine by me"],
    labels: ["Status", "Demos", "Retro", "Plan"],
  },
  class: {
    id: "class",
    tab: "Class",
    call: "Year 8 Maths",
    people: [clips.teacher, clips.leo, clips.sam],
    guest: "Leo",
    board: "1/2 + 1/4 = ?",
    note: ["Half first,", "then a quarter"],
  },
};

export const sceneOrder: SceneId[] = ["family", "team", "class"];
