import { WHO_WE_ARE, type LegalDoc } from "./types";

export const termsOfService: LegalDoc = {
  slug: "terms",
  title: "Terms of Service",
  summary: "The agreement between you and Connect when you use the service.",
  version: "0.2 (draft)",
  effective: null,
  updated: "2026-12-23",
  reviewed: false,
  sections: [
    { id: "who", heading: "Who we are", blocks: [WHO_WE_ARE] },
    {
      id: "agreement",
      heading: "This agreement",
      blocks: [
        "By creating an account or using Connect you agree to these terms, our Privacy Policy, our Acceptable Use Policy and our Community Guidelines. If you do not agree, please do not use Connect.",
      ],
    },
    {
      id: "eligibility",
      heading: "Who can use Connect",
      blocks: [
        "You must be at least 12 years old. If you are 12, a parent or guardian must approve your account and agrees to these terms for you. They can take that back until you turn 13, and your account is then closed and deleted. If you are under 18, please read these terms with a parent or guardian.",
        "You may not use Connect if the law forbids you from doing so, or if we have closed your account for breaking these terms.",
      ],
    },
    {
      id: "account",
      heading: "Your account",
      blocks: [
        "Keep your sign-in methods (your email inbox, Google account or passkeys) secure, and tell us if you think someone else has used your account. Give accurate information, including your date of birth.",
      ],
    },
    {
      id: "content",
      heading: "Your content",
      blocks: [
        "You own what you create and upload, such as messages, whiteboards, materials, assignments and recordings.",
        "You give us a limited permission to store, copy, process and show your content only as needed to run Connect for you and the people you share it with. This permission ends when you delete the content, except for copies kept for a short time in backups or where the law requires us to keep them.",
        "You are responsible for having the right to share what you upload.",
      ],
    },
    {
      id: "hosts",
      heading: "Hosts and teachers",
      blocks: [
        "If you host meetings or run classes, you are responsible for how you use the tools: who you invite, what you share, and how you treat participants and students.",
        "Recording laws differ between places. Some require everyone's permission. Before you record, you must make sure recording is allowed and that participants know. Connect always shows when a meeting is being recorded, but this does not replace your duty to ask.",
        "Teachers who use Connect with students must follow any rules that apply to them, such as their school's policies.",
      ],
    },
    {
      id: "free",
      heading: "Price and fair use",
      blocks: [
        "Connect is free. No feature will be locked behind a paid plan. If a paid option is ever offered, it will only add costly extra capacity or be a voluntary way to support the project, and these terms will be updated before it is.",
        "To keep Connect running for everyone, fair-use limits (such as storage space and meeting size) apply equally to all users and are published on our Features page.",
      ],
    },
    {
      id: "availability",
      heading: "Availability and changes",
      blocks: [
        "Connect is being built and will change. We will try to keep it running and to warn you before removing anything important, but we cannot promise it will always be available or free of errors.",
      ],
    },
    {
      id: "ending",
      heading: "Ending your use",
      blocks: [
        "You can delete your account at any time in your settings.",
        "We may suspend or close accounts that break these terms or put others at risk. Where it is safe and lawful, we will tell you why and give you a chance to respond or appeal.",
      ],
    },
    {
      id: "copyright",
      heading: "Copyright complaints",
      blocks: [
        "If you believe content on Connect infringes your copyright, send us a notice through the address on our Contact page with: your contact details, the work you own, where the content is on Connect, and a statement that you believe in good faith the use is not authorised. We will review it, remove content where appropriate and tell the person who posted it. A formal process, including any agent registration the law requires, will be set up before launch.",
      ],
    },
    {
      id: "disclaimers",
      heading: "Disclaimers and liability",
      blocks: [
        "[Placeholder pending legal review] Connect is provided as it is, without warranties beyond those the law requires. To the extent the law allows, we are not liable for indirect losses or for loss of data you did not back up. Nothing in these terms limits rights you have as a consumer that cannot be limited by law.",
      ],
    },
    {
      id: "law",
      heading: "Governing law",
      blocks: [
        "[Placeholder pending legal review] The governing law and courts will be stated here once Connect's legal entity and home country are decided.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to these terms",
      blocks: [
        "We will post every version here. For important changes we will tell you by email and in the app before they take effect, and ask you to accept them the next time you sign in.",
      ],
    },
    {
      id: "contact",
      heading: "Contact",
      blocks: ["Questions about these terms: use the address on our Contact page."],
    },
  ],
};
