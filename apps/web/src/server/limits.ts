/**
 * How much one person may create or send. Far above real use, low enough that a script or a
 * stolen session cannot fill the database or turn Connect's mailbox into a spam sender (SEC-03).
 */

/** People one account may invite by email in a day, to meetings and classes together. */
export const INVITES_PER_DAY = 400;
/** Times one meeting may be changed in a day: every change emails everyone invited. */
export const CHANGES_PER_DAY = 20;
/** Times one person may invite the same address in a day, over all their meetings and classes. */
export const INVITES_PER_ADDRESS = 20;
/** New guests from one network in one meeting in an hour: a full classroom behind one connection. */
export const GUESTS_PER_NETWORK = 40;
/** Times a parent may give permission back in a day. Taking it back is always possible. */
export const RESTORES_PER_DAY = 5;
/** New boards, classes, or meetings (each counted apart) in an hour. */
export const NEW_ITEMS_PER_HOUR = 60;

export const SLOW_DOWN = "You are doing this very often. Please wait a while and try again.";
