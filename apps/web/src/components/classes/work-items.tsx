import Link from "next/link";

export type WorkItem = {
  id: string;
  kind: string;
  title: string;
  url: string | null;
  file: { id: string; name: string; sizeBytes: number } | null;
  board: { id: string; title: string } | null;
};

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Files, links and boards attached to an assignment or handed in as work. With `remove`, each
 * row gets a Remove button bound to that item (a server action).
 */
export function WorkItems({
  items,
  label,
  empty,
  remove,
  boardNote,
}: {
  items: WorkItem[];
  label: string;
  empty?: string;
  remove?: (itemId: string) => () => Promise<void>;
  boardNote?: string;
}) {
  if (items.length === 0) {
    return empty ? <p className="text-sm text-text-2">{empty}</p> : null;
  }
  return (
    <ul
      aria-label={label}
      className="divide-y divide-border-subtle rounded-md border border-border-subtle"
    >
      {items.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0">
            {m.kind === "file" && m.file ? (
              <a href={`/api/files/${m.file.id}`} className="font-medium hover:underline">
                {m.title}
              </a>
            ) : m.kind === "board" && m.board ? (
              <Link href={`/boards/${m.board.id}`} className="font-medium hover:underline">
                {m.title}
              </Link>
            ) : m.url ? (
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-medium hover:underline"
              >
                {m.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span className="font-medium">{m.title}</span>
            )}
            <p className="text-sm text-muted">
              {m.kind === "file" && m.file
                ? `File, ${fileSize(m.file.sizeBytes)}`
                : m.kind === "board"
                  ? `Whiteboard${boardNote ? `, ${boardNote}` : ""}`
                  : m.url
                    ? `Link to ${new URL(m.url).hostname}`
                    : ""}
            </p>
          </div>
          {remove ? (
            <form action={remove(m.id)}>
              <button type="submit" className="text-sm text-text-2 hover:text-danger">
                Remove<span className="sr-only"> {m.title}</span>
              </button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PrivateComments({
  comments,
  timeZone,
  note = "Only you and the teachers of this class see these.",
  children,
}: {
  note?: string;
  comments: { id: string; body: string; createdAt: Date; author: { name: string } }[];
  timeZone: string;
  children?: React.ReactNode;
}) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <section aria-labelledby="pc-h" className="space-y-3">
      <h3 id="pc-h" className="text-sm font-semibold">
        Private comments
      </h3>
      <p className="text-sm text-muted">{note}</p>
      {comments.length > 0 ? (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="text-sm">
              <p>
                <span className="font-medium">{c.author.name}</span>{" "}
                <span className="text-muted">{f.format(c.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {children}
    </section>
  );
}
