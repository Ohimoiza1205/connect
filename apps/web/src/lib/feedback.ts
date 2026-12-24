/** Opens the feedback dialog, which the root layout keeps ready on every page (D-090). */
export const FEEDBACK_EVENT = "connect:feedback";
export const askFeedback = () => window.dispatchEvent(new Event(FEEDBACK_EVENT));

export const FEEDBACK_KINDS = {
  problem: "Something does not work",
  idea: "I have an idea",
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
export const MAX_FEEDBACK = 2000;
