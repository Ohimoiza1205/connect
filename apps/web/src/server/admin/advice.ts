/** What to do about each kind of alert, in one sentence, and where. Longer steps: docs/RUNBOOKS.md. */
export const ALERT_ADVICE: Record<
  string,
  { area: string; advice: string; link: { href: string; label: string } }
> = {
  staff_sign_in_failures: {
    area: "Security",
    advice:
      "If this was not you, someone is trying your Admin sign-in. They cannot get in without your authenticator app.",
    link: { href: "/admin/security", label: "See who tried" },
  },
  staff_new_network: {
    area: "Security",
    advice:
      "Fine if you are travelling or changed provider. If not, sign the other devices out now.",
    link: { href: "/admin/security", label: "Check devices" },
  },
  mass_export: {
    area: "Security",
    advice:
      "Each download needed a fresh sign-in. The list says when one account did it more than once.",
    link: { href: "/admin/audit?action=data_exported", label: "See the downloads" },
  },
  signup_spike: {
    area: "Accounts",
    advice:
      "May be a class joining together, or a script. People shows the newest ones. You can pause new accounts while you look.",
    link: { href: "/admin/brakes", label: "Pause new accounts" },
  },
  job_failures: {
    area: "Service",
    advice: "Reminders, clean-up or email may be late. The page shows which job and why.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  service_down: {
    area: "Service",
    advice: "People notice this right now. It clears by itself when the service answers again.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  email_failing: {
    area: "Email",
    advice:
      "Check the mail account's password and its daily limit. Email that waits is kept and goes out later.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  server_errors: {
    area: "Service",
    advice: "People saw an error page. The list shows where, with the code from their screen.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  browser_reports: {
    area: "Service",
    advice:
      "Our own server saw nothing wrong, and such reports can be made up. Open that kind of page yourself, in the browser that the list names.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  backup_late: {
    area: "Backups",
    advice:
      "If the server is lost today, the newest work is lost with it. Usually the disk is full.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  disk_low: {
    area: "Storage",
    advice:
      "Old backups make room by themselves. If it keeps falling, see what fills the server, or make its disk bigger while everything still works.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  boards_unsaved: {
    area: "Whiteboards",
    advice:
      "The database refuses to save, most often because the disk is full. Make room, and the whiteboards save themselves.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  call_minutes: {
    area: "Video calls",
    advice:
      "The LiveKit website shows the exact number. A bigger plan costs money; a video server of your own has no limit.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  virus_list_old: {
    area: "Files",
    advice: "Files are still checked, but not for the newest viruses. Restart the scanner.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
  restore_failed: {
    area: "Backups",
    advice: "The backups may not be usable. Make a new one and test it before you need it.",
    link: { href: "/admin/operations", label: "Open Operations" },
  },
};
