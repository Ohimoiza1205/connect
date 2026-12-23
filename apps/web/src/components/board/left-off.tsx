import Link from "next/link";
import { cn } from "@/lib/cn";

/** The whiteboard a repeating meeting or a class keeps, as it was left. For its owner. */
export function LeftOff({
  board,
  when,
  className,
}: {
  board: { id: string; editedAt: string };
  when: string;
  className?: string;
}) {
  return (
    <Link href={`/boards/${board.id}`} className={cn("group block", className)}>
      <span className="block aspect-[4/3] overflow-hidden rounded-lg border border-border bg-white transition-[border-color] duration-100 group-hover:border-accent">
        {/* Drawn by our own server for this person; the image component would only copy it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/boards/${board.id}/picture?v=${new Date(board.editedAt).getTime()}`}
          alt=""
          className="size-full"
        />
      </span>
      <span className="mt-2 block text-sm text-text-2 group-hover:underline">
        Where you left off, {when}
      </span>
    </Link>
  );
}
