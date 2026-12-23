/** Days between a deletion request and the actual deletion (ACC-08). Signing in and choosing "Keep my account" cancels it. */
export const DELETION_GRACE_DAYS = 30;

/** Days a parent has to change their mind after taking back permission; then the account is erased. */
export const WITHDRAWN_DAYS = 7;
