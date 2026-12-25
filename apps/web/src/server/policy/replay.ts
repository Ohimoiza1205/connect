import type { ClassRole } from "./classroom";

/**
 * Who may open, change or delete a lesson replay (D-096). Only people of that lesson: the class it
 * was for, or whoever was in the meeting while it was kept.
 */
export interface ReplayFacts {
  isAuthor: boolean;
  /** The account of the person who kept it can be used. */
  authorActive: boolean;
  /** The people of the lesson may open it. */
  shared: boolean;
  ready: boolean;
  /** Our staff ended the meeting: nobody opens anything of it for now. */
  closed: boolean;
  /** For a class: this person's place in it now, or null. Undefined when there is no class. */
  classRole: ClassRole | null | undefined;
  /** Without a class: they host the meeting. */
  isHost: boolean;
  /** Without a class: they were there while it was kept, and nobody took them out. */
  wasThere: boolean;
  /** Without a class: one of the two blocked the other. */
  blocked: boolean;
}
export interface ReplayRights {
  view: boolean;
  /** Share it or keep it private. */
  manage: boolean;
  remove: boolean;
}
const NOTHING: ReplayRights = { view: false, manage: false, remove: false };

export function replayRights(f: ReplayFacts): ReplayRights {
  if (f.isAuthor) return { view: !f.closed, manage: true, remove: true };
  if (f.closed) return NOTHING;
  const runsIt =
    f.classRole === undefined
      ? f.isHost && !f.blocked
      : f.classRole === "owner" || f.classRole === "coteacher";
  if (runsIt) return { view: true, manage: true, remove: true };
  const belongs = f.classRole === undefined ? f.wasThere && !f.blocked : f.classRole === "student";
  return { ...NOTHING, view: belongs && f.shared && f.ready && f.authorActive };
}
