/**
 * Small helps for the sign-in email, worked out in the browser from fixed lists. Nothing is
 * looked up or sent, so they say nothing about whether an address has an account (SEC-04).
 */
const COMMON = [
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "live.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "googlemail.com",
  "yahoo.co.uk",
  "hotmail.co.uk",
];

/** Edits (including swapped neighbours) to turn one word into another, stopping above `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array.from({ length: b.length }, () => 0),
  ]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

/** "ada@gmial.com" suggests "ada@gmail.com". Null when the address looks fine or unknown. */
export function suggestEmail(email: string): string | null {
  const at = email.trim().lastIndexOf("@");
  if (at < 1) return null;
  const local = email.trim().slice(0, at);
  const domain = email
    .trim()
    .slice(at + 1)
    .toLowerCase();
  if (domain.length < 5 || COMMON.includes(domain)) return null;
  // Real services that are one letter from a common one.
  if (["mail.com", "gmx.com", "ymail.com", "email.com"].includes(domain)) return null;
  const max = domain.length > 8 ? 2 : 1;
  let best: string | null = null;
  let score = max + 1;
  for (const c of COMMON) {
    const n = distance(domain, c, max);
    if (n < score) [best, score] = [c, n];
  }
  return best ? `${local}@${best}` : null;
}

const INBOXES: Record<string, { label: string; url: string }> = {
  "gmail.com": { label: "Open Gmail", url: "https://mail.google.com/" },
  "googlemail.com": { label: "Open Gmail", url: "https://mail.google.com/" },
  "outlook.com": { label: "Open Outlook", url: "https://outlook.live.com/mail/" },
  "hotmail.com": { label: "Open Outlook", url: "https://outlook.live.com/mail/" },
  "live.com": { label: "Open Outlook", url: "https://outlook.live.com/mail/" },
  "yahoo.com": { label: "Open Yahoo Mail", url: "https://mail.yahoo.com/" },
  "icloud.com": { label: "Open iCloud Mail", url: "https://www.icloud.com/mail" },
  "proton.me": { label: "Open Proton Mail", url: "https://mail.proton.me/" },
};

/** Where this address's mail is read on the web, for well-known services only. */
export function inboxFor(email: string): { label: string; url: string } | null {
  const domain = email
    .trim()
    .slice(email.trim().lastIndexOf("@") + 1)
    .toLowerCase();
  return Object.hasOwn(INBOXES, domain) ? INBOXES[domain]! : null;
}
