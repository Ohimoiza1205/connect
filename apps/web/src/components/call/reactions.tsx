"use client";

/** Seven are plenty: what people say with a face or a hand while somebody else talks. */
export const REACTIONS = [
  ["👍", "Thumbs up"],
  ["👏", "Applause"],
  ["❤️", "Heart"],
  ["😂", "Laughing"],
  ["😮", "Surprised"],
  ["🎉", "Celebrate"],
  ["🤔", "Thinking"],
] as const;

export type Reaction = { id: string; e: number; who: string };

export function ReactionRow({
  onReact,
  className = "",
}: {
  onReact: (e: number) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="React" className={`flex justify-between ${className}`}>
      {REACTIONS.map(([sign, name], e) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          title={name}
          onClick={() => onReact(e)}
          className="grid h-11 min-w-9 flex-1 place-items-center rounded-lg text-2xl hover:bg-white/10"
        >
          {sign}
        </button>
      ))}
    </div>
  );
}

/** Beside the video for a moment, with the name of whoever sent it. */
export function ReactionsShown({ list }: { list: Reaction[] }) {
  return (
    <ul
      aria-hidden="true"
      className="pointer-events-none absolute bottom-14 left-3 z-10 flex flex-col items-start gap-1.5"
    >
      {list.map((r) => (
        <li
          key={r.id}
          className="flex items-center gap-2 rounded-full bg-black/70 py-1 pr-3 pl-2 text-sm font-medium motion-safe:animate-[connect-fade-up_200ms_ease-out]"
        >
          <span className="text-2xl">{REACTIONS[r.e]![0]}</span>
          {r.who}
        </li>
      ))}
    </ul>
  );
}
