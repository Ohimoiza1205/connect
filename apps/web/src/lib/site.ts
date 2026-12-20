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
  updated: "2026-12-20",
} as const;

export type NavLink = { href: string; label: string };

export const mainNav: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
  { href: "/status", label: "Status" },
];

export const footerNav: { heading: string; links: NavLink[] }[] = [
  {
    heading: "Connect",
    links: [
      { href: "/features", label: "Features" },
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Support",
    links: [
      { href: "/help", label: "Help Center" },
      { href: "/status", label: "System status" },
      { href: "/security", label: "Security" },
      { href: "/accessibility", label: "Accessibility" },
    ],
  },
  {
    heading: "Policies (drafts)",
    links: [
      { href: "/legal/privacy", label: "Privacy Policy" },
      { href: "/legal/terms", label: "Terms of Service" },
      { href: "/legal/acceptable-use", label: "Acceptable Use" },
      { href: "/legal/cookies", label: "Cookie Policy" },
      { href: "/legal/community-guidelines", label: "Community Guidelines" },
    ],
  },
];
