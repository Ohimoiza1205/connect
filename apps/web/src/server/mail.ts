import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { serverEnv } from "@/lib/env";

export type Email = { to: string; subject: string; text: string; html: string };

/** Where the development outbox writes emails (one JSON object per line). */
export const OUTBOX_FILE = path.join(process.cwd(), ".outbox", "emails.jsonl");

let transporter: Transporter | undefined;

/**
 * Send an email. In development and tests EMAIL_TRANSPORT=outbox writes it to a local file
 * instead, so no real email is sent. Production must use SMTP (validated in env.ts).
 */
export async function sendEmail(email: Email): Promise<void> {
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
  transporter ??= nodemailer.createTransport(env.SMTP_URL);
  await transporter.sendMail({ from: env.EMAIL_FROM, ...email });
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

/** A plain, accessible email layout. Every dynamic value is escaped. */
export function layout(paragraphs: string[], highlight?: string): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  const code = highlight
    ? `<p style="margin:0 0 16px;font-size:32px;font-weight:600;letter-spacing:6px">${escapeHtml(highlight)}</p>`
    : "";
  return `<!doctype html><html lang="en"><body style="font-family:Inter,Segoe UI,Arial,sans-serif;color:#14171c;line-height:1.5;padding:24px"><p style="margin:0 0 24px;font-weight:600;color:#1d5bd6">connect</p>${code}${body}</body></html>`;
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
      code,
    ),
  };
}

export function guardianRequestEmail(to: string, childName: string, link: string): Email {
  return {
    to,
    subject: `${childName} would like to use Connect`,
    text: `${childName} has asked to use Connect, an app for video calls, classes and shared whiteboards. Because they are 12, they need a parent or guardian to approve.\n\nReview and decide here (the link works for 7 days):\n${link}\n\nIf you do not know this person, you can ignore this email and the account will not be activated.`,
    html: `${layout([
      `${childName} has asked to use Connect, an app for video calls, classes and shared whiteboards. Because they are 12, they need a parent or guardian to approve.`,
      "If you do not know this person, you can ignore this email and the account will not be activated.",
    ]).replace(
      "</body>",
      `<p><a href="${escapeHtml(link)}" style="color:#1d5bd6">Review the request</a> (works for 7 days)</p></body>`,
    )}`,
  };
}
