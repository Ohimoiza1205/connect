/**
 * Feature tips (D-026). A tip is information only: never an upgrade prompt. People see at most
 * one at a time, never a tip they closed, and none once they choose "Don't show tips again".
 */
export type TipPlace = "home" | "call";

export interface Tip {
  id: string;
  place: TipPlace;
  title: string;
  body: string;
  /** Where "Show me" goes, when the tip has somewhere to go. */
  href?: string;
}

export const TIPS: readonly Tip[] = [
  {
    id: "home-join-by-code",
    place: "home",
    title: "Join with a code",
    body: "Someone read you a meeting code? Type it in the join box, with or without the dashes.",
  },
  {
    id: "home-schedule-invites",
    place: "home",
    title: "Invites go straight to calendars",
    body: "When you schedule a meeting, everyone you invite gets an email with a calendar invite they can add in one click.",
    href: "/meetings/new",
  },
  {
    id: "home-lobby",
    place: "home",
    title: "You decide who gets in",
    body: "People you invite join directly. Anyone else waits in the lobby until you let them in. You can change this for each meeting.",
  },
  {
    id: "call-background-blur",
    place: "call",
    title: "Blur your background",
    body: "Keep the focus on you. Press More, then Background and sound, to blur what is behind you or pick a background.",
  },
  {
    id: "call-whiteboard",
    place: "call",
    title: "Draw together",
    body: "Press Whiteboard to open a shared board everyone in the call can draw and write on. You can bring in a PDF too.",
  },
  {
    id: "call-share-screen",
    place: "call",
    title: "Show your screen",
    body: "Press Share screen to show a window, a browser tab or your whole screen. Tab sharing can include its sound, and people can draw on it with Annotate.",
  },
  {
    id: "call-raise-hand",
    place: "call",
    title: "Raise your hand",
    body: "Want to speak without interrupting? Press Raise hand. The host sees your hand in order.",
  },
];

/** The next tip to show in a place, or null. */
export function pickTip(
  place: TipPlace,
  dismissed: ReadonlySet<string>,
  tipsOff: boolean,
  /** What the person has plainly done already: nobody is told how to do that. */
  known: ReadonlySet<string> = new Set(),
): Tip | null {
  if (tipsOff) return null;
  return TIPS.find((t) => t.place === place && !dismissed.has(t.id) && !known.has(t.id)) ?? null;
}

export function isTipId(id: string): boolean {
  return TIPS.some((t) => t.id === id);
}
