import type { LegalDoc } from "./types";

export const cookiePolicy: LegalDoc = {
  slug: "cookies",
  title: "Cookie Policy",
  summary: "Which cookies Connect uses, and why there is no cookie banner.",
  version: "0.4 (draft)",
  effective: null,
  updated: "2026-12-29",
  reviewed: false,
  sections: [
    {
      id: "website",
      heading: "Browsing the website: no cookies",
      blocks: [
        "Reading the website sets no cookies and shows no ads. That is why there is no cookie banner. We count visits to the public pages with Vercel Web Analytics, which stores nothing on your device. The Privacy Policy says what it sees and how to say no.",
        "Two things can be kept in the open browser tab, and only there: whether you paused the videos, and, if you choose to keep the drawing you made on the home page, that drawing. The drawing is removed when you save it or remove it, after an hour, or when you close the tab.",
      ],
    },
    {
      id: "signed-in",
      heading: "When you sign in: strictly necessary cookies only",
      blocks: [
        "Signing in uses these cookies. They are secure, cannot be read by scripts on the page, and are sent only to Connect. On the live site the names of the better-auth cookies start with __Secure-.",
        {
          list: [
            "better-auth.session_token: keeps you signed in. Lasts up to 30 days, or until you sign out.",
            "connect_known: remembers that you have signed in on this browser before, so that strangers asking for codes in your name cannot keep you out. It does not sign you in, and is sent only to the sign-in service. Lasts 180 days.",
            "connect_try_later: set only when someone gives an age under 12 while making an account. It holds no name and no date, and stops new accounts on that browser for one day.",
            "better-auth.state and related short-lived cookies: protect the Continue with Google step from forgery. Removed within minutes.",
          ],
        },
        "Strictly necessary cookies do not need consent, but we always tell you about them. We may also store small settings on your own device (for example your camera choice) so the app remembers them. These stay on your device.",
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
