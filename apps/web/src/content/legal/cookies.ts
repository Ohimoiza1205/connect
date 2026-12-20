import type { LegalDoc } from "./types";

export const cookiePolicy: LegalDoc = {
  slug: "cookies",
  title: "Cookie Policy",
  summary: "Which cookies Connect uses, and why there is no cookie banner.",
  version: "0.1 (draft)",
  effective: null,
  updated: "2026-12-20",
  reviewed: false,
  sections: [
    {
      id: "today",
      heading: "Today: no cookies",
      blocks: [
        "This website sets no cookies and uses no similar tracking technology. It has no analytics, no ads and no third-party scripts. That is why there is no cookie banner.",
      ],
    },
    {
      id: "when-accounts-open",
      heading: "When sign-in opens",
      blocks: [
        "Signing in will need one strictly necessary cookie to keep you signed in. It will be secure, not readable by scripts, sent only to Connect, and listed here by name with how long it lasts before sign-in opens. Strictly necessary cookies do not need consent, but we will always tell you about them.",
        "We may also store small settings on your own device (for example your camera choice) so the app remembers them. These stay on your device.",
      ],
    },
    {
      id: "never",
      heading: "What we will not use",
      blocks: [
        "No advertising cookies, no cross-site tracking, and no analytics cookies. If we ever want usage measurement that needs a cookie, we will ask for your consent first and update this policy.",
      ],
    },
    {
      id: "control",
      heading: "Your control",
      blocks: [
        "You can block or delete cookies in your browser settings. Blocking the sign-in cookie will stop you from staying signed in.",
      ],
    },
  ],
};
