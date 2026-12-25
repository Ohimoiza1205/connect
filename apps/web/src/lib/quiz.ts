import { z } from "zod";

/**
 * Quizzes that mark themselves (D-083): what a question is, what an answer is, and what it earns.
 * Used by the form that makes one, by the page that asks it and by the server that marks it.
 * The right answers are part of the quiz, so only `asked` may go to a student.
 */
export const QUESTION_KINDS = {
  choice: "One answer",
  choices: "Several answers",
  short: "A word or a few",
  number: "A number",
  long: "A longer text, marked by you",
} as const;
export type QuestionKind = keyof typeof QUESTION_KINDS;

export type Question = {
  id: string;
  kind: QuestionKind;
  text: string;
  points: number;
  /** To choose from, and which are right. */
  options: string[];
  right: number[];
  /** Words that count as right for a short answer. */
  words: string[];
  /** A number, and how far off is still right. */
  number: number | null;
  within: number;
};
export type Quiz = {
  questions: Question[];
  /** When a student sees what was right: at once, or when the work is returned. */
  show: "now" | "returned";
  /** Everyone gets the choices in another order. */
  shuffle: boolean;
};
/** Places in `options`, or what was typed. */
export type Answer = number[] | string;
export type Answers = Record<string, Answer>;
/** What each question earned, by its id. */
export type Parts = Record<string, number>;

export const QUIZ_LIMITS = { questions: 60, options: 10, words: 10, text: 2000, answer: 10_000 };

const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const question = z.object({
  id,
  kind: z.enum(Object.keys(QUESTION_KINDS) as [QuestionKind, ...QuestionKind[]]),
  text: z.string().trim().max(QUIZ_LIMITS.text),
  points: z.number().int().min(0).max(100),
  options: z.array(z.string().trim().max(500)).max(QUIZ_LIMITS.options).default([]),
  right: z.array(z.number().int().min(0)).max(QUIZ_LIMITS.options).default([]),
  words: z.array(z.string().trim().max(200)).max(QUIZ_LIMITS.words).default([]),
  number: z.number().finite().nullable().default(null),
  within: z.number().finite().min(0).default(0),
});
const quiz = z.object({
  questions: z.array(question).max(QUIZ_LIMITS.questions),
  show: z.enum(["now", "returned"]).default("returned"),
  shuffle: z.boolean().default(false),
});

/** A quiz as it is stored. Null for an assignment that has none. */
export function quizOf(stored: unknown): Quiz | null {
  const r = quiz.safeParse(stored);
  return r.success && r.data.questions.length > 0 ? r.data : null;
}

/** A quiz from the form, or what is still wrong with it, in words. */
export function readQuiz(input: unknown): { quiz: Quiz } | { error: string } {
  const r = quiz.safeParse(input);
  if (!r.success) return { error: "Something in the quiz could not be read. Check the questions." };
  const questions: Question[] = [];
  for (const [i, q] of r.data.questions.entries()) {
    const say = (what: string) => ({ error: `Question ${i + 1}: ${what}` });
    if (!q.text) return say("write what you want to ask.");
    const clean: Question = { ...q, options: [], right: [], words: [], number: null, within: 0 };
    if (q.kind === "choice" || q.kind === "choices") {
      // Empty lines are left out, and what is right moves along with its words.
      const kept = q.options.flatMap((text, at) => (text ? [{ text, at }] : []));
      clean.options = kept.map((o) => o.text);
      clean.right = kept.flatMap((o, now) => (q.right.includes(o.at) ? [now] : []));
      if (kept.length < 2) return say("give at least two answers to choose from.");
      if (clean.right.length === 0) return say("mark the right answer.");
      if (q.kind === "choice" && clean.right.length > 1) return say("mark one right answer.");
    } else if (q.kind === "short") {
      clean.words = q.words.filter(Boolean);
      if (clean.words.length === 0) return say("write the right answer.");
    } else if (q.kind === "number") {
      if (q.number === null) return say("write the right number.");
      clean.number = q.number;
      clean.within = q.within;
    }
    questions.push(clean);
  }
  if (questions.length === 0) return { error: "Add at least one question." };
  if (new Set(questions.map((q) => q.id)).size !== questions.length)
    return { error: "Two questions are the same one. Remove one of them." };
  const most = fullMarks({ ...r.data, questions });
  if (most < 1 || most > 1000) return { error: "All points together must be from 1 to 1000." };
  return { quiz: { ...r.data, questions } };
}

export const fullMarks = (q: Quiz) => q.questions.reduce((n, x) => n + x.points, 0);

/** A question as a student may see it: without what is right. */
export type AskedQuestion = Pick<Question, "id" | "kind" | "text" | "points"> & {
  /** In the order this student sees them, with the place each one really has. */
  options: { at: number; text: string }[];
};
export function asked(q: Quiz, who: string): AskedQuestion[] {
  return q.questions.map(({ id, kind, text, points, options }) => {
    const all = options.map((text, at) => ({ at, text }));
    return { id, kind, text, points, options: q.shuffle ? shuffled(all, `${who}:${id}`) : all };
  });
}

/** Always the same order for the same words, so a page that loads again does not jump about. */
function shuffled<T>(list: T[], seed: string): T[] {
  let n = 2166136261;
  for (const c of seed) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9;
    const j = (n >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Answers from a browser or the database, made to fit the quiz, always in its order. */
export function cleanAnswers(q: Pick<Quiz, "questions">, input: unknown): Answers {
  const given = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out: Answers = {};
  for (const x of q.questions) {
    const a = Object.hasOwn(given, x.id) ? given[x.id] : undefined;
    if (x.kind === "choice" || x.kind === "choices") {
      if (!Array.isArray(a)) continue;
      const places = [...new Set(a)]
        .filter((n): n is number => Number.isInteger(n) && n >= 0 && n < x.options.length)
        .sort((m, n) => m - n)
        .slice(0, x.kind === "choice" ? 1 : undefined);
      if (places.length) out[x.id] = places;
    } else if (typeof a === "string" && a.trim()) {
      out[x.id] = a.slice(0, x.kind === "long" ? QUIZ_LIMITS.answer : 500);
    }
  }
  return out;
}

/** Capitals, spaces, accents typed another way and a full stop at the end do not matter. */
const plain = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!]+$/, "")
    .trim();

/** "3,5" and "3.5" are the same number, and so are "1 000" and "1000". */
export function numberFrom(s: string): number | null {
  const v = s
    .trim()
    .replace(/[\s\u00a0]/g, "")
    .replace("\u2212", "-")
    .replace(",", ".");
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : null;
}

/** Whether an answer is right. Null when a person has to read it. */
export function isRight(q: Question, a: Answer | undefined): boolean | null {
  if (q.kind === "long") return a === undefined ? false : null;
  if (a === undefined) return false;
  if (q.kind === "choice" || q.kind === "choices")
    return Array.isArray(a) && a.length === q.right.length && a.every((n) => q.right.includes(n));
  if (typeof a !== "string") return false;
  if (q.kind === "short") return q.words.some((w) => plain(w) === plain(a));
  // "x = 5" and "$5" are answers too. A unit is not looked at, because it may be the wrong one.
  const n = numberFrom(a.replace(/^\s*[a-z]\s*=/i, "").replace(/^\s*[$€£]/, ""));
  // A hair more than asked for, or 0.1 + 0.2 would be wrong for 0.3.
  return n !== null && q.number !== null && Math.abs(n - q.number) <= q.within + 1e-9;
}

/** What the answers earn without anyone reading them. Longer texts are left out. */
export function markQuiz(q: Quiz, answers: Answers): Parts {
  const parts: Parts = {};
  for (const x of q.questions) {
    const right = isRight(x, answers[x.id]);
    if (right !== null) parts[x.id] = right ? x.points : 0;
  }
  return parts;
}

/** Everything together, or null while a question still has no points. */
export function quizTotal(q: Quiz, parts: Parts): number | null {
  let sum = 0;
  for (const x of q.questions) {
    const n = parts[x.id];
    if (n === undefined) return null;
    sum += n;
  }
  return Math.round(sum * 10) / 10;
}

/** The right answer in words, for the student who may see it now. */
export function rightAnswer(q: Question): string {
  if (q.kind === "choice" || q.kind === "choices")
    return q.right.map((i) => q.options[i]).join(", ");
  if (q.kind === "short") return q.words.join(" or ");
  if (q.kind === "number")
    return q.within ? `${q.number}, give or take ${q.within}` : String(q.number);
  return "";
}

/** What was answered, in words. */
export function answerText(q: Question, a: Answer | undefined): string {
  if (a === undefined) return "";
  return Array.isArray(a) ? a.map((i) => q.options[i]).join(", ") : a;
}
