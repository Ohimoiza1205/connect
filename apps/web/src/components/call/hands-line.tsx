"use client";
import { CallIcon } from "./icons";

export type Hand = { id: string; name: string; room: number | null };

const nameOf = (h: Hand) => (h.room ? `${h.name} in Room ${h.room}` : h.name);

/** "Mia has a hand up", or who comes after. */
export function handsText(hands: Hand[]): string {
  const [first, second, ...more] = hands;
  if (!first) return "";
  if (!second) return `${nameOf(first)} has a hand up`;
  return `${nameOf(first)} has a hand up, then ${nameOf(second)}${more.length ? ` and ${more.length} more` : ""}`;
}

/**
 * What the person with the raised hand reads. before: hands that went up earlier. told: whether
 * the hosts got it, for someone in a breakout room; null when it is still on its way.
 */
export function myHandText(before: number, hostHere: boolean, told: boolean | null): string {
  if (!hostHere && told) return "Your hand is up. The host has been told.";
  if (!hostHere) return "Your hand is up. The host is not in this room now.";
  if (before === 0) return "Your hand is up. You are next.";
  return `Your hand is up. ${before} ${before === 1 ? "person is" : "people are"} before you.`;
}

/**
 * Who is waiting to speak, in the order they asked, in one line above the controls. It looks the
 * same over the gallery, a shared screen, the whiteboard and a phone held sideways, and it stays
 * until someone deals with it. Nobody has to search the pictures for a small hand.
 */
export function HandsLine(props: {
  hands: Hand[];
  /** Someone is asking to come in: on a phone that comes first, there is room for one line. */
  behind: boolean;
  onTalk: (h: Hand) => void;
  /** Set while only the hosts draw on an open whiteboard: a hand is often about the board then. */
  onDraw?: (h: Hand) => void;
  onLower: (h: Hand) => void;
  onJoin: (h: Hand) => void;
  onLowerAll: () => void;
}) {
  const first = props.hands[0];
  if (!first) return null;
  const plain = "h-11 rounded-md px-3 font-medium text-[#8ab4f8] hover:bg-white/10";
  const filled = "h-11 rounded-full bg-accent px-4 font-medium text-on-accent";
  return (
    <section
      aria-label="Raised hands"
      className={`mx-3 mb-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-[#3a3423] px-4 py-1.5 sm:mx-auto ${props.behind ? "cramped:hidden" : ""}`}
    >
      <p className="flex min-w-0 items-center gap-2 text-[0.9375rem] font-medium text-[#fde293]">
        <CallIcon name="hand" size={20} />
        <span className="wrap-anywhere">{handsText(props.hands)}</span>
      </p>
      <div className="flex gap-1">
        {first.room ? (
          <button type="button" onClick={() => props.onJoin(first)} className={filled}>
            Go to Room {first.room}
          </button>
        ) : (
          <>
            {props.onDraw ? (
              <button type="button" onClick={() => props.onDraw?.(first)} className={filled}>
                Let them draw
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => props.onTalk(first)}
              className={props.onDraw ? plain : filled}
            >
              Let them talk
            </button>
          </>
        )}
        <button type="button" onClick={() => props.onLower(first)} className={plain}>
          {first.room ? "Dismiss" : "Lower hand"}
        </button>
        {props.hands.length > 2 ? (
          <button type="button" onClick={props.onLowerAll} className={plain}>
            Lower all
          </button>
        ) : null}
      </div>
    </section>
  );
}
