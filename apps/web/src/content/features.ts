/**
 * What belongs to every account, and the limits, for the Features page. Every item is built and
 * covered by tests, but Connect is not open to the public yet, and the website says so
 * (LEGAL_REQUIREMENTS section 6). The products themselves are in products.ts.
 */
export const accountItems = [
  "Sign in without a password",
  "Text size, light and dark",
  "Keyboard control",
  "Page for parents of 12-year-olds",
  "Download your data",
  "Delete your account",
];

/** Fair-use limits. The first two are goals until measured; the rest are what the app does now. */
export const fairUseLimits: { resource: string; limit: string }[] = [
  { resource: "People on video in one call", limit: "Goal 50, tested with 10" },
  { resource: "Length of a call", limit: "No limit" },
  { resource: "One uploaded file", limit: "20 MB" },
  { resource: "Uploaded files per person", limit: "500 MB" },
  { resource: "One whiteboard, with its pictures", limit: "50 MB" },
  { resource: "People invited by email in a day", limit: "About 140" },
  { resource: "People in one class", limit: "Goal 200" },
];
