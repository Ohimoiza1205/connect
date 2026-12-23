/**
 * Public website structure. Facts about the organisation live here so every page says the same
 * thing. Rule: nothing here may claim a company, address or certification that does not exist
 * (CLAUDE.md rule 5, LEGAL_REQUIREMENTS section 6).
 */
export const site = {
  name: "Connect",
  tagline: "Meet, teach, learn and collaborate in one place.",
  /** Honest legal status, shown in the footer and policies. */
  legalStatus:
    "Connect is an independent project in development. It is not yet a registered company.",
  /** Date the website content was last reviewed. */
  updated: "2026-12-23",
} as const;

export type NavLink = { href: string; label: string };

export const mainNav: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/draw", label: "Draw" },
  { href: "/security", label: "Security" },
  { href: "/help", label: "Help" },
  { href: "/about", label: "About" },
];

export const footerNav: { heading: string; links: NavLink[] }[] = [
  {
    heading: "Product",
    links: [
      { href: "/features#meet", label: "Meetings" },
      { href: "/features#whiteboard", label: "Whiteboard" },
      { href: "/features#classroom", label: "Classroom" },
      { href: "/draw", label: "Draw for someone" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Support",
    links: [
      { href: "/help", label: "Help Center" },
      { href: "/practice", label: "A practice call for someone" },
      { href: "/check", label: "Check camera and sound" },
      { href: "/status", label: "System status" },
      { href: "/accessibility", label: "Accessibility" },
    ],
  },
  {
    heading: "Legal (drafts)",
    links: [
      { href: "/legal/privacy", label: "Privacy Policy" },
      { href: "/legal/terms", label: "Terms of Service" },
      { href: "/legal/acceptable-use", label: "Acceptable Use" },
      { href: "/legal/cookies", label: "Cookie Policy" },
      { href: "/legal/community-guidelines", label: "Community Guidelines" },
    ],
  },
];
