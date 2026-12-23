import type { LegalDoc } from "./types";

export const communityGuidelines: LegalDoc = {
  slug: "community-guidelines",
  title: "Community Guidelines",
  summary: "How we expect people to treat each other in meetings, classes and messages.",
  version: "0.1 (draft)",
  effective: null,
  updated: "2026-12-20",
  reviewed: false,
  sections: [
    {
      id: "spirit",
      heading: "The spirit",
      blocks: [
        "Connect is for families, friends, teachers and students. Treat people the way you would in a good classroom or at a family table: with patience, respect and honesty.",
      ],
    },
    {
      id: "meetings",
      heading: "In meetings",
      blocks: [
        {
          list: [
            "Join only meetings you were invited to, and do not share links meant for others.",
            "Mute when you are not speaking in large meetings, and let hosts run the meeting.",
            "Ask before you record. Recording is always shown to everyone.",
            "Share your screen only with things everyone is comfortable seeing.",
          ],
        },
      ],
    },
    {
      id: "classes",
      heading: "In classes",
      blocks: [
        {
          list: [
            "Teachers: keep conversations with students to class spaces, give fair and private feedback, and protect students' work and grades.",
            "Students: do your own work, respect your classmates, and tell your teacher or a parent if something makes you uncomfortable.",
            "Everyone: remember that classes can include people as young as 12.",
          ],
        },
      ],
    },
    {
      id: "safety",
      heading: "Safety",
      blocks: [
        "Never ask someone under 18 for personal information, photos or to meet in person outside the class. If someone is in danger, contact your local emergency services first.",
      ],
    },
    {
      id: "reporting",
      heading: "Reporting problems",
      blocks: [
        "You can block or report anyone you met: in a call under People, in a conversation, in a class under People, and in Settings under Privacy and data. Without an account, use People in the call or the address on our Contact page. Reports are reviewed by people, kept confidential, and the person reported is not told who reported them.",
      ],
    },
    {
      id: "enforcement",
      heading: "What we do",
      blocks: [
        "We look at the reported situation, not private content we were not shown. Depending on what happened we may remove content, warn, limit features, or suspend or close an account, as described in the Acceptable Use Policy.",
      ],
    },
  ],
};
