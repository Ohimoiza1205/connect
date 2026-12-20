import type { LegalDoc } from "./types";

export const acceptableUsePolicy: LegalDoc = {
  slug: "acceptable-use",
  title: "Acceptable Use Policy",
  summary: "What you may not do on Connect, so it stays safe for everyone.",
  version: "0.1 (draft)",
  effective: null,
  updated: "2026-12-20",
  reviewed: false,
  sections: [
    {
      id: "not-allowed",
      heading: "Not allowed",
      blocks: [
        "Do not use Connect to:",
        {
          list: [
            "harass, bully, threaten or intimidate anyone;",
            "share content that sexualises or exploits children (we report it to the authorities);",
            "share sexual content, graphic violence or content promoting self-harm in meetings or classes with people who have not agreed to it, and never with minors;",
            "promote hatred or violence against people because of who they are;",
            "record a meeting or class without the knowledge of the people in it, or where the law requires their permission and you do not have it;",
            "join meetings or classes you were not invited to, or share invitations to let others disrupt them;",
            "pretend to be someone else, or mislead people about who you are;",
            "send spam or unwanted bulk invitations or messages;",
            "share malware or links designed to trick people;",
            "break the law, or infringe other people's copyright or privacy.",
          ],
        },
      ],
    },
    {
      id: "service",
      heading: "Protecting the service",
      blocks: [
        {
          list: [
            "Do not try to get into accounts, meetings, boards or data that are not yours.",
            "Do not overload or disrupt the service, for example with automated traffic or denial-of-service attacks.",
            "Do not get around fair-use limits, bans or blocks, for example by creating extra accounts.",
            "Do not copy or scrape the service or other people's content in bulk.",
          ],
        },
      ],
    },
    {
      id: "security-research",
      heading: "Security research",
      blocks: [
        "Good-faith security research is welcome if you follow the rules on our Security page: use only your own accounts and data, do not disrupt the service, and report what you find to us privately first.",
      ],
    },
    {
      id: "enforcement",
      heading: "What happens if the rules are broken",
      blocks: [
        "Depending on how serious it is, we may remove content, give a warning, limit features, or suspend or close an account. Where the law requires, or someone is in danger, we may contact the authorities. You can report a problem to us and, where it is safe, appeal a decision about your account.",
      ],
    },
  ],
};
