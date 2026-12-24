/**
 * Feature tips (D-026). A tip is information only: never an upgrade prompt. People see at most
 * one at a time, never a tip they closed, and none once they choose "No more tips".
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
    body: "Type a meeting code in the join box.",
  },
  {
    id: "home-schedule-invites",
    place: "home",
    title: "Invites go straight to calendars",
    body: "People you invite to a meeting get a calendar invite by email.",
    href: "/meetings/new",
  },
  {
    id: "home-lobby",
    place: "home",
    title: "You decide who gets in",
    body: "Anyone you did not invite waits until you let them in.",
  },
  {
    id: "call-background-blur",
    place: "call",
    title: "Blur your background",
    body: "Press More, then Background and sound.",
  },
  {
    id: "call-whiteboard",
    place: "call",
    title: "Draw together",
    body: "Press Whiteboard. Everyone in the call can draw on it.",
  },
  {
    id: "call-share-screen",
    place: "call",
    title: "Show your screen",
    body: "Press Share screen to show a window, a tab or your whole screen.",
  },
  {
    id: "call-raise-hand",
    place: "call",
    title: "Raise your hand",
    body: "Press Raise hand to speak next.",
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
