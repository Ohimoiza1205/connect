/**
 * How much one person may create or send. Far above real use, low enough that a script or a
 * stolen session cannot fill the database or turn Connect's mailbox into a spam sender (SEC-03).
 */

/** People one account may invite by email in a day, to meetings and classes together. */
export const INVITES_PER_DAY = 400;
/** Times one meeting may be changed in a day: every change emails everyone invited. */
export const CHANGES_PER_DAY = 20;
/**
 * Emails about meetings that people were already asked to: changes, moved dates, "we are waiting".
 * Counted per person who gets one, over all meetings. Without it, one account with two big meetings
 * could use up the day's email of everybody on Connect.
 */
export const MEETING_MAIL_PER_DAY = 600;
/** New boards, classes, or meetings (each counted apart) in an hour. */
export const NEW_ITEMS_PER_HOUR = 60;

export const SLOW_DOWN = "You are doing this very often. Please wait a while and try again.";
