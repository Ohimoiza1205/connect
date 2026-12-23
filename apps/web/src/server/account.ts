/** Days between a deletion request and the actual deletion (ACC-08). Signing in and choosing "Keep my account" cancels it. */
export const DELETION_GRACE_DAYS = 30;

/** Days a parent has to change their mind after taking back permission; then the account is erased. */
export const WITHDRAWN_DAYS = 7;

/** The deletion date of an account that is being erased right now: too late to stop it. */
export const ERASING = new Date(0);
