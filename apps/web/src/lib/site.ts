/**
 * Public website structure. Facts about the organisation live here so every page says the same
 * thing. Rule: nothing here may claim a company, address or certification that does not exist
 * (CLAUDE.md rule 5, LEGAL_REQUIREMENTS section 6).
 */
export const site = {
  name: "Connect",
  tagline: "Meet, teach, learn and collaborate in one place.",
  /** Honest legal status, shown in the footer and policies. */
  legalStatus: "Connect is an independent project, not yet a registered company.",
  /** Date the website content was last reviewed. */
  updated: "2026-12-25",
} as const;

export type NavLink = { href: string; label: string };

/** Beside the Products menu. */
export const mainNav: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/security", label: "Security" },
  { href: "/help", label: "Help" },
  { href: "/about", label: "About" },
];

export const footerNav: { heading: string; links: NavLink[] }[] = [
  {
    heading: "Product",
    links: [
      { href: "/products/meetings", label: "Meetings" },
      { href: "/products/whiteboard", label: "Whiteboard" },
      { href: "/products/classroom", label: "Classroom" },
      { href: "/products/messages", label: "Messages and calendar" },
      { href: "/features", label: "All features" },
      { href: "/draw", label: "Send a drawing" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/security", label: "Security" },
      { href: "/status", label: "System status" },
    ],
  },
  {
    heading: "Support",
    links: [
      { href: "/help", label: "Help" },
      { href: "/practice", label: "Practice call" },
      { href: "/check", label: "Camera and sound check" },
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
