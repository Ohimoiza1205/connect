/** What to send to people who should come: when it is, and all they have to do. */
export function invitationText(m: {
  title: string;
  /** In the sender's time zone, with its name. Null for a meeting that is open now. */
  when: string | null;
  link: string;
  /** People without an account can join. */
  guests: boolean;
  passcode: boolean;
}): string {
  return [
    m.title,
    m.when,
    "",
    m.guests
      ? "Open this link and type your name. There is nothing to install."
      : "Open this link and sign in to Connect. There is nothing to install.",
    m.link,
    m.passcode ? "It asks for a passcode. I will send it to you." : null,
  ]
    .filter((line) => line !== null)
    .join("\n");
}
