import Link from "next/link";

/** A whiteboard as it looks: its own picture, its name and one line about it. */
export function BoardTile({
  id,
  title,
  line,
  editedAt,
  drawn,
}: {
  id: string;
  title: string;
  line: string;
  editedAt: Date | string;
  /** Something was drawn on it. */
  drawn: boolean;
}) {
  return (
    <li className="min-w-0">
      <Link href={`/boards/${id}`} className="group block rounded-lg">
        <span className="board-paper block aspect-[4/3] overflow-hidden rounded-lg border border-border bg-white transition-[border-color] duration-100 group-hover:border-accent">
          {drawn ? (
            // Drawn by our own server for this person; the image component would only copy it.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/boards/${id}/picture?v=${new Date(editedAt).getTime()}`}
              alt=""
              loading="lazy"
              className="size-full"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-sm text-[#52596b]">
              Nothing drawn yet
            </span>
          )}
        </span>
        <span className="mt-2.5 block truncate font-medium group-hover:underline">{title}</span>
        <span className="block truncate text-sm text-text-2">{line}</span>
      </Link>
    </li>
  );
}
