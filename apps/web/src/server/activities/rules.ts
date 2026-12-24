/** Polls, questions and the countdown of a call (D-083): what each person sees. Pure functions. */

export const ACTIVITY_LIMITS = {
  question: 300,
  option: 120,
  options: 10,
  pollsPerDay: 60,
  questionsPerDay: 300,
  timerMinutes: 180,
};

export type PollRow = {
  id: string;
  question: string;
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  correct: number[];
  state: string;
  votes: { voterKey: string; name: string | null; choices: number[] }[];
};

export type PollView = {
  id: string;
  question: string;
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  /** It has right answers. */
  quiz: boolean;
  state: "draft" | "open" | "closed";
  mine: number[] | null;
  answered: number;
  /** How many chose each option. Null while others may still be swayed by it. */
  counts: number[] | null;
  correct: number[] | null;
  /** Who chose each option, for the hosts of a poll with names. */
  names: string[][] | null;
};

const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Whether an answer to a quiz question is right: all of the right ones, and none of the wrong. */
export const isRight = (choices: number[], correct: number[]) =>
  correct.length > 0 && same(choices, correct);

/** Only the hosts see results before the poll is over, and the right answer before that too. */
export function viewPoll(p: PollRow, me: string | null, isMod: boolean): PollView {
  const over = p.state === "closed";
  const mayLook = isMod || over;
  return {
    id: p.id,
    question: p.question,
    options: p.options,
    multiple: p.multiple,
    anonymous: p.anonymous,
    quiz: p.correct.length > 0,
    state: p.state as PollView["state"],
    mine: p.votes.find((v) => v.voterKey === me)?.choices ?? null,
    answered: p.votes.length,
    counts: mayLook
      ? p.options.map((_, i) => p.votes.filter((v) => v.choices.includes(i)).length)
      : null,
    correct: mayLook && p.correct.length > 0 ? p.correct : null,
    names:
      isMod && !p.anonymous
        ? p.options.map((_, i) =>
            p.votes.flatMap((v) => (v.choices.includes(i) && v.name ? [v.name] : [])),
          )
        : null,
  };
}

/** The answer as it is kept, or null when it does not fit the poll. */
export function cleanChoices(
  p: { options: string[]; multiple: boolean },
  choices: number[],
): number[] | null {
  const clean = [...new Set(choices)].filter((c) => Number.isInteger(c)).sort((a, b) => a - b);
  if (clean.length === 0 || clean.some((c) => c < 0 || c >= p.options.length)) return null;
  return p.multiple || clean.length === 1 ? clean : null;
}

export type TimerView = { endsAt: string; seconds: number };

/** The countdown while it runs, and for a moment after, so that "time is up" is seen by all. */
export function viewTimer(
  m: { timerEndsAt: Date | null; timerSeconds: number | null },
  now: Date,
): TimerView | null {
  if (!m.timerEndsAt || now.getTime() - m.timerEndsAt.getTime() > 10_000) return null;
  return { endsAt: m.timerEndsAt.toISOString(), seconds: m.timerSeconds ?? 0 };
}

export type QuestionView = {
  id: string;
  text: string;
  by: string;
  votes: number;
  voted: boolean;
  mine: boolean;
  answered: boolean;
};

/** Open ones first, the most wanted on top; of two alike the one that was asked first. */
export const byWanted = (
  a: { votes: number; answered: boolean; at: number },
  b: { votes: number; answered: boolean; at: number },
) => Number(a.answered) - Number(b.answered) || b.votes - a.votes || a.at - b.at;

export type ActivitiesView = {
  polls: PollView[];
  questions: QuestionView[];
  timer: TimerView | null;
  /** The server's clock, so that a countdown is right on a computer whose own clock is not. */
  now: string;
};
