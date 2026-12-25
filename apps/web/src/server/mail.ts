import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";
import { serverEnv } from "@/lib/env";
import { plainName } from "@/lib/plain-name";

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** A calendar invitation (RFC 5545), sent so mail apps show Add to calendar buttons. */
  icalEvent?: { method: "REQUEST" | "CANCEL"; content: string };
  /** Extra headers, such as List-Unsubscribe for notification emails (NOT-02). */
  headers?: Record<string, string>;
};

/** Where the development outbox writes emails (one JSON object per line). */
export const OUTBOX_FILE = path.join(process.cwd(), ".outbox", "emails.jsonl");

/** quick: someone is waiting for a sign-in code. patient: from the outbox, where nobody is. */
const transporters: { quick?: Transporter; patient?: Transporter } = {};

/** As many emails as the outbox sends at once. */
const CONNECTIONS = 3;

/**
 * Send an email and wait for the mail server's answer. Only src/server/email uses this: everything
 * else hands its email to queueEmails there, or a sign-in code to sendNow. In development and tests EMAIL_TRANSPORT=outbox writes it to a local file
 * instead, so no real email is sent. Production must use SMTP (validated in env.ts).
 */
export async function sendEmail(email: Email, queued?: { id: string }): Promise<void> {
  const env = serverEnv();
  if (env.EMAIL_TRANSPORT === "outbox") {
    await mkdir(path.dirname(OUTBOX_FILE), { recursive: true });
    await appendFile(
      OUTBOX_FILE,
      `${JSON.stringify({ ...email, at: new Date().toISOString() })}\n`,
    );
    return;
  }
  if (!env.SMTP_URL) throw new Error("SMTP_URL is not set, so email cannot be sent.");
  const pace = queued ? "patient" : "quick";
  const transporter = (transporters[pace] ??= nodemailer.createTransport({
    url: env.SMTP_URL,
    pool: true,
    maxConnections: CONNECTIONS,
    maxMessages: 50,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    // Some servers check an email for a minute before they confirm it. Giving up on them early
    // would send it again.
    socketTimeout: queued ? 120_000 : 15_000,
    dnsTimeout: 5_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  } as SMTPPool.Options));
  const { icalEvent, headers, ...rest } = email;
  await transporter.sendMail({
    from: env.EMAIL_FROM,
    ...rest,
    // The same for every try, so mail apps can tell that a second copy is the same email.
    ...(queued
      ? { messageId: `<${queued.id}@${env.EMAIL_FROM.match(/@([\w.-]+)/)?.[1] ?? "connect"}>` }
      : {}),
    ...(headers ? { headers } : {}),
    ...(icalEvent
      ? {
          icalEvent: {
            method: icalEvent.method.toLowerCase(),
            filename: "invite.ics",
            content: icalEvent.content,
          },
        }
      : {}),
  });
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

/** Where withLink puts the button and the quieter links. Dynamic text is escaped, so it cannot hold these. */
const BUTTON = "<!--button-->";
const LINKS = "<!--links-->";

/**
 * The look of every email (D-097): the logo, one white card, one button. Tables and inline styles,
 * because mail apps know little else, and no pictures, because many block them. Every dynamic value
 * is escaped.
 */
export function layout(
  paragraphs: string[],
  part: {
    /** A sign-in code, large enough to copy by hand. */
    code?: string;
    /** What the email is about, such as the name of a meeting. */
    title?: string;
    /** Under the title, such as its time. */
    when?: string;
  } = {},
): string {
  const text = (p: string) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`;
  const title = part.title
    ? `<h1 style="margin:0 0 ${part.when ? 4 : 16}px;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;color:#0d1117">${escapeHtml(part.title)}</h1>`
    : "";
  const when = part.when
    ? `<p style="margin:0 0 20px;font-size:18px;color:#0d1117">${escapeHtml(part.when)}</p>`
    : "";
  const code = part.code
    ? `<p style="margin:0 0 24px;padding:18px 0;border-radius:14px;background:#e8effd;color:#0d1117;text-align:center;font-family:Menlo,Consolas,monospace;font-size:34px;line-height:1.2;font-weight:700;letter-spacing:8px">${escapeHtml(part.code)}</p>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#eef1f6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f6;font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#39414e"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left"><tr><td style="padding:0 4px 18px;font-size:20px;font-weight:600;letter-spacing:-0.02em;color:#0d1117"><span style="display:inline-block;width:12px;height:12px;margin-right:9px;border:4px solid #1d5bd6;border-radius:50%;vertical-align:-3px"></span>connect</td></tr><tr><td style="padding:32px 32px 20px;border-radius:20px;background:#ffffff">${title}${when}${code}${paragraphs.map(text).join("")}${BUTTON}</td></tr><tr><td style="padding:18px 4px 0;font-size:14px;color:#596273">${LINKS}</td></tr></table></td></tr></table></body></html>`;
}

export function signInCodeEmail(to: string, code: string): Email {
  return {
    to,
    subject: `${code} is your Connect code`,
    text: `Your Connect code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.`,
    html: layout(
      [
        "Use this code to continue to Connect. It works for 10 minutes.",
        "If you did not ask for it, you can ignore this email. Nobody can sign in without the code.",
      ],
      { code },
    ),
  };
}

function linkedEmail(to: string, subject: string, lines: string[], link: string, label: string) {
  return {
    to,
    subject,
    text: [...lines, `${label}:\n${link}`].join("\n\n"),
    html: withLink(layout(lines, { title: subject }), link, label),
  };
}

/** Mail apps show their own button for this. */
const oneClickStop = (link: string) => ({
  "List-Unsubscribe": `<${link}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

const longDay = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(d);

/** Asks a parent for permission. The page behind the link has the full explanation. */
export function guardianRequestEmail(
  to: string,
  child: { name: string; email: string },
  link: string,
  contact: string,
): Email {
  return linkedEmail(
    to,
    "Your permission is needed on Connect",
    [
      "A child wants to use Connect, an app for video calls, classes and shared whiteboards, and gave us your address as their parent or guardian. They are 12, so they cannot use it without your permission.",
      `Their name, as they typed it: ${plainName(child.name)}. Their email address: ${child.email}`,
      "The link below explains what Connect would keep about them, who would see it, and how you can take permission back later. It works for 7 days.",
      "Until you say yes, the account stays closed. If nobody does, it is deleted.",
      `If you do not know this child, open the link and say so, or ignore this email. Questions: ${contact}`,
    ],
    link,
    "Read and decide",
  );
}

/** Proof for the parent that they said yes, with the way back. Holds nothing that can act. */
export function guardianConfirmedEmail(
  to: string,
  childName: string,
  parentPage: string,
  contact: string,
): Email {
  return linkedEmail(
    to,
    "You gave permission on Connect",
    [
      `Someone with this email address gave permission for ${plainName(childName)} to use Connect, as their parent or guardian.`,
      "On the parent page you can see that the account is on and which classes it is in, and you can take your permission back. You do not need an account: we email you a link when you ask for one.",
      `If this was not you, take permission back there or write to ${contact}.`,
    ],
    parentPage,
    "Open the parent page",
  );
}

export function guardianApprovedEmail(to: string, link: string): Email {
  return linkedEmail(
    to,
    "Your parent or guardian said yes",
    [
      "You can use Connect now.",
      "In Settings, under Privacy, you can see what your parent or guardian can see: that your account is on, your classes and your teachers. Not your messages, your calls or your grades.",
    ],
    link,
    "Open Connect",
  );
}

export function parentLinkEmail(to: string, link: string): Email {
  return linkedEmail(
    to,
    "Your link to the parent page on Connect",
    [
      "Someone asked for a link to the parent page with this address. It works once, in the next 30 minutes.",
      "If it was not you, you can ignore this email.",
    ],
    link,
    "Open the parent page",
  );
}

/** To the parent when childName is given, otherwise to the child. */
export function permissionWithdrawnEmail(
  to: string,
  childName: string | null,
  erased: Date,
  app: string,
): Email {
  const day = longDay(erased);
  if (childName) {
    return linkedEmail(
      to,
      "You took back permission on Connect",
      [
        `${plainName(childName)} cannot use Connect any more and was signed out everywhere.`,
        `On ${day} the account and what belongs to it are deleted. Until then you can give permission again on the parent page.`,
      ],
      `${app}/parent`,
      "Open the parent page",
    );
  }
  return linkedEmail(
    to,
    "Your Connect account is closed for now",
    [
      "Your parent or guardian took back their permission, so you cannot use Connect at the moment.",
      `On ${day} your account will be deleted, unless they change their mind. Until then you can sign in to download what is yours.`,
    ],
    `${app}/sign-in`,
    "Sign in",
  );
}

/** The person who said yes turned out not to be the parent, or staff put them aside. */
export function askAgainEmail(to: string, erased: Date, app: string): Email {
  return linkedEmail(
    to,
    "We need to ask a parent again",
    [
      "The permission for your Connect account does not count any more, so the account is closed until another parent or guardian says yes.",
      `Sign in and give us their email address. If nobody has said yes by ${longDay(erased)}, the account is deleted.`,
    ],
    `${app}/sign-in`,
    "Sign in",
  );
}

export function permissionRestoredEmail(to: string, link: string): Email {
  return linkedEmail(
    to,
    "You can use Connect again",
    ["Your parent or guardian gave permission again. Everything is as it was."],
    link,
    "Open Connect",
  );
}

/** The first link of an email is its button. Any other is small, under the card. */
export function withLink(html: string, link: string, label: string): string {
  const [href, words] = [escapeHtml(link), escapeHtml(label)];
  if (html.includes(BUTTON))
    return html.replace(
      BUTTON,
      () =>
        `<p style="margin:8px 0 16px"><a href="${href}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#1d5bd6;color:#ffffff;font-weight:600;text-decoration:none">${words}</a></p>`,
    );
  return html.replace(
    LINKS,
    () =>
      `<a href="${href}" style="display:inline-block;margin:0 18px 8px 0;color:#1747a6">${words}</a>${LINKS}`,
  );
}

export type AccountNotice = "paused" | "resumed" | "deletion" | "kept" | "photo";

/** What Connect staff did to an account. Never the reason, a report, or who decided. */
export function accountNoticeEmail(
  to: string,
  notice: AccountNotice,
  about: { contact: string; erased: Date | null; waitsForParent: boolean },
): Email {
  const { contact, erased } = about;
  const day = erased
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(erased)
    : "30 days from now";
  const mistake = `If you think this is a mistake, write to ${contact} from this address.`;
  const { subject, lines } = {
    paused: {
      subject: "Your Connect account is paused",
      lines: [
        "The Connect team paused your account, so you cannot use Connect for now.",
        erased
          ? `It will still be deleted on ${day}, as announced before.`
          : "Nothing was deleted.",
        "You can still sign in to download your data.",
        mistake,
      ],
    },
    resumed: {
      subject: "Your Connect account is not paused any more",
      lines: [
        about.waitsForParent
          ? "The Connect team ended the pause of your account. A parent or guardian still has to approve it before you can use Connect."
          : "The Connect team ended the pause of your account. Sign in as usual.",
      ],
    },
    deletion: {
      subject: "Your Connect account will be deleted",
      lines: [
        `The Connect team marked your account for deletion. On ${day} the account and what is in it will be erased for good.`,
        "Until then you can sign in and download your data.",
        `If you did not ask for this, or want to keep the account, write to ${contact} from this address before that day.`,
      ],
    },
    kept: {
      subject: "Your Connect account will not be deleted",
      lines: ["The Connect team stopped the deletion of your account. Nothing was erased."],
    },
    photo: {
      subject: "Your photo on Connect was removed",
      lines: [
        "The Connect team removed your profile photo. People see your initials instead, and you cannot add another photo.",
        mistake,
      ],
    },
  }[notice];
  return { to, subject, text: lines.join("\n\n"), html: layout(lines, { title: subject }) };
}

export function staffCodeEmail(to: string, code: string): Email {
  return {
    to,
    subject: `${code} is your Connect Admin code`,
    text: `Your Connect Admin sign-in code is ${code}\n\nIt works for 10 minutes. You will also need your authenticator app. If you did not try to sign in, someone knows your address. They cannot get in without your authenticator app.`,
    html: layout(
      [
        "Use this code to sign in to Connect Admin. It works for 10 minutes. You will also need your authenticator app.",
        "If you did not try to sign in, someone knows your address. They cannot get in without your authenticator app.",
      ],
      { code },
    ),
  };
}

export function staffInviteEmail(to: string, roleName: string, link: string): Email {
  return {
    to,
    subject: "You have been invited to Connect Admin",
    text: `You have been invited to Connect Admin as ${roleName}.\n\nSet up your account here (the link works for 72 hours). You will need an authenticator app such as Google Authenticator, Microsoft Authenticator or 2FAS:\n${link}\n\nIf you were not expecting this, you can ignore it.`,
    html: withLink(
      layout(
        [
          `You have been invited to Connect Admin as ${roleName}.`,
          "You will need an authenticator app such as Google Authenticator, Microsoft Authenticator or 2FAS. The link works for 72 hours. If you were not expecting this, you can ignore it.",
        ],
        { title: "Connect Admin" },
      ),
      link,
      "Set up your staff account",
    ),
  };
}

export function signupInviteEmail(to: string, from: string, link: string): Email {
  return {
    to,
    subject: `${from} invited you to try Connect`,
    text: `${from} invited you to try Connect: video meetings, classes and shared whiteboards in your browser. It is a private test, and it is free.\n\nMake your account with this email address (${to}). There is no password: we send you a code each time you sign in.\n${link}\n\nIf you were not expecting this, you can ignore it. We forget your address after 60 days.`,
    html: withLink(
      layout(
        [
          `${from} invited you to try Connect: video meetings, classes and shared whiteboards in your browser. It is a private test, and it is free.`,
          `Make your account with this email address (${to}). There is no password: we send you a code each time you sign in.`,
          "If you were not expecting this, you can ignore it. We forget your address after 60 days.",
        ],
        { title: "Try Connect" },
      ),
      link,
      "Make your account",
    ),
  };
}

export function newSignupEmail(to: string, name: string, email: string, link: string): Email {
  return {
    to,
    subject: `New Connect account: ${name}`,
    text: `${name} (${email}) just finished signing up to Connect.\n\nSee them in Connect Admin:\n${link}\n\nYou get these emails because sign-up notifications are on in your Admin settings.`,
    html: withLink(
      layout([
        `${name} (${email}) just finished signing up to Connect.`,
        "You get these emails because sign-up notifications are on in your Admin settings.",
      ]),
      link,
      "Open in Connect Admin",
    ),
  };
}

export function signupDigestEmail(
  to: string,
  day: string,
  people: { name: string; email: string }[],
  link: string,
): Email {
  const lines = people.map((p) => `${p.name} (${p.email})`);
  const intro =
    people.length === 1
      ? `1 person finished signing up to Connect on ${day} (UTC).`
      : `${people.length} people finished signing up to Connect on ${day} (UTC).`;
  const outro = "You get this summary because daily sign-up emails are on in your Admin settings.";
  return {
    to,
    subject: `Connect sign-ups on ${day}: ${people.length}`,
    text: `${intro}\n\n${lines.join("\n")}\n\nSee them in Connect Admin:\n${link}\n\n${outro}`,
    html: withLink(layout([intro, ...lines, outro]), link, "Open in Connect Admin"),
  };
}

export function opsAlertEmail(to: string, message: string, link: string): Email {
  const outro =
    "Connect sends these alerts to Admin owners and administrators. Each alert is emailed once until it is resolved in Admin.";
  return {
    to,
    subject: `Connect alert: ${message}`,
    text: `${message}\n\nSee it in Connect Admin:\n${link}\n\n${outro}`,
    html: withLink(layout([outro], { title: message }), link, "Open in Connect Admin"),
  };
}

/** Tells staff that a report waits. Nothing about the people or what was said leaves Admin. */
export function reportWaitingEmail(to: string, first: boolean, link: string): Email {
  const what = first
    ? "Someone sent a report that should be read first: a child sent it, or it is about someone's safety."
    : "Someone was reported on Connect. Please read the report and decide.";
  const outro = "What was reported is only shown in Connect Admin.";
  return {
    to,
    subject: first ? "Connect: a report to read first" : "Connect: a new report",
    text: `${what}\n\nRead it in Connect Admin:\n${link}\n\n${outro}`,
    html: withLink(layout([what, outro]), link, "Read the report"),
  };
}

/** Says no more than that there is something: the words are only shown in Admin. */
export function feedbackWaitingEmail(to: string, link: string): Email {
  const what = "Someone sent feedback about Connect.";
  return {
    to,
    subject: "Connect: new feedback",
    text: `${what}\n\nRead it in Connect Admin:\n${link}`,
    html: withLink(layout([what]), link, "Read the feedback"),
  };
}

export function feedbackAnswerEmail(to: string, answer: string, asked: string): Email {
  const intro = "Thank you for your feedback. Here is our answer:";
  const quote = `You wrote: ${asked.length > 300 ? `${asked.slice(0, 300).trimEnd()}...` : asked}`;
  return {
    to,
    subject: "An answer to your feedback about Connect",
    text: [intro, answer, quote].join("\n\n"),
    html: layout([intro, ...answer.split(/\n+/).filter((l) => l.trim()), quote]),
  };
}

export function meetingInviteEmail(
  to: string,
  m: {
    title: string;
    host: string;
    when: string;
    /** The meeting moved: the time this person was told before. */
    oldWhen?: string | null;
    /** The person was invited before, and something else about it is new. */
    changed?: boolean;
    /** Only one date of a repeating meeting moved. */
    oneDate?: boolean;
    /** That date had been cancelled, and takes place after all. */
    back?: boolean;
    /** Where this person can say that they cannot come. */
    cantCome: string;
    /** They had said so about the time it was before. */
    askAgain?: boolean;
    passcode: boolean;
    link: string;
    code: string;
    ics: string;
  },
): Email {
  const what = m.back
    ? `This meeting takes place after all. ${m.host} had cancelled this date.`
    : m.oldWhen
      ? m.oneDate
        ? `${m.host} moved this meeting, this once. The other dates stay as they are.`
        : `${m.host} moved this meeting to a new time.`
      : m.changed
        ? `${m.host} changed this meeting. The time is the same.`
        : `${m.host} invited you to a Connect meeting.`;
  const was = m.oldWhen && !m.back ? [`It was ${m.oldWhen}`] : [];
  const again = m.askAgain
    ? [
        `You had said that you can't come. If the new time does not suit you either, please say so again.`,
      ]
    : [];
  const ask = m.passcode ? [`You will be asked for a passcode. ${m.host} can give it to you.`] : [];
  return {
    to,
    subject: `${m.back ? "On again" : m.oldWhen ? "New time" : m.changed ? "Changed" : "Invitation"}: ${m.title} (${m.when})`,
    text: [
      what,
      [m.title, m.when, ...was].join("\n"),
      ...again,
      `Join: ${m.link}\nMeeting code: ${m.code}`,
      ...ask,
      `This invitation is for ${to}. It opens in your browser. No download needed.`,
      `Can't come? Tell ${m.host}: ${m.cantCome}`,
    ].join("\n\n"),
    html: withLink(
      withLink(
        layout(
          [
            what,
            ...was,
            ...again,
            ...ask,
            `Meeting code: ${m.code}. It opens in your browser, no download needed. This invitation is for ${to}.`,
          ],
          { title: m.title, when: m.when },
        ),
        m.link,
        "Join the meeting",
      ),
      m.cantCome,
      "I can't come",
    ),
    icalEvent: { method: "REQUEST", content: m.ics },
  };
}

/** The host is in the call and this person is not. */
export function hostWaitsEmail(
  to: string,
  m: {
    title: string;
    host: string;
    link: string;
    /** For people with an account, who choose their emails. */
    stop: { link: string; oneClick: string } | null;
  },
): Email {
  const what = `${m.host} is in the meeting now and is waiting for you.`;
  const html = withLink(
    layout([what, "It opens in your browser, no download needed."], { title: m.title }),
    m.link,
    "Join the meeting",
  );
  return {
    to,
    subject: `${m.host} is waiting: ${m.title}`,
    text: `${what}\n\n${m.title}\n\nJoin: ${m.link}\n\nIt opens in your browser. No download needed.${m.stop ? `\n\nTurn off emails like this: ${m.stop.link}` : ""}`,
    html: m.stop ? withLink(html, m.stop.link, "Turn off emails like this") : html,
    ...(m.stop ? { headers: oneClickStop(m.stop.oneClick) } : {}),
  };
}

export function meetingCancelledEmail(
  to: string,
  m: {
    title: string;
    host: string;
    when: string;
    ics: string;
    /** The meeting goes on without this person. */
    uninvited?: boolean;
    /** Only one date of a repeating meeting does not take place. */
    oneDate?: boolean;
  },
): Email {
  const what = m.uninvited
    ? `${m.host} took you off the list for this meeting. You do not need to come.`
    : m.oneDate
      ? `${m.host} cancelled this meeting for one date. The other dates stay as they are.`
      : `${m.host} cancelled this meeting.`;
  return {
    to,
    subject: `${m.uninvited ? "No longer invited" : "Cancelled"}: ${m.title} (${m.when})`,
    text: `${what}\n\n${m.title}\n${m.when}`,
    html: layout([what], { title: m.title, when: m.when }),
    icalEvent: { method: "CANCEL", content: m.ics },
  };
}

export function classInviteEmail(
  to: string,
  c: { className: string; teacher: string; role: "coteacher" | "student"; link: string },
): Email {
  const as = c.role === "coteacher" ? "a co-teacher" : "a student";
  return {
    to,
    subject: `Invitation to join ${c.className} on Connect`,
    text: `${c.teacher} invited you to join ${c.className} as ${as}.\n\nJoin: ${c.link}\n\nSign in with this email address (${to}) to accept. The link works for 14 days.`,
    html: withLink(
      layout(
        [
          `${c.teacher} invited you to join ${c.className} as ${as}.`,
          `Sign in with this email address (${to}) to accept. The link works for 14 days.`,
        ],
        { title: c.className },
      ),
      c.link,
      "Join the class",
    ),
  };
}

/** A notification by email (NOT-02), with a link to open it and one to turn these emails off. */
export function notificationEmail(
  to: string,
  n: {
    title: string;
    body: string | null;
    link: string;
    typeLabel: string;
    unsubscribe: string;
    oneClick: string;
  },
): Email {
  const footer = `You get these emails for "${n.typeLabel}". Turn them off: ${n.unsubscribe}`;
  return {
    to,
    subject: n.title,
    text: `${n.title}\n\n${n.body ? `${n.body}\n\n` : ""}Open in Connect: ${n.link}\n\n${footer}`,
    html: withLink(
      withLink(layout(n.body ? [n.body] : [], { title: n.title }), n.link, "Open in Connect"),
      n.unsubscribe,
      `Turn off emails for "${n.typeLabel}"`,
    ),
    headers: oneClickStop(n.oneClick),
  };
}
