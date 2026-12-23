import type { Metadata } from "next";
import Link from "next/link";
import { dueText } from "@/server/assignments/format";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { CommentForm, PostForm } from "@/components/classes/forms";
import { buttonVariants } from "@/components/ui/button";
import { clock, dayWord } from "@/lib/relative-time";
import {
  commentAction,
  deleteCommentAction,
  deletePostAction,
  postAction,
} from "@/server/actions/classes";
import { classForMember, stream } from "@/server/classes/service";
import { canInClass } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class stream" };

/** Stream (CLS-04, COM-02): announcements and class comments. */
export default async function StreamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const { classroom: c, role } = view;
  const ctx = {
    role,
    archived: Boolean(c.archivedAt),
    settings: { studentsCanPost: c.studentsCanPost, studentsCanComment: c.studentsCanComment },
  };
  const canPost = canInClass(ctx, "post_announcement").allowed;
  const canComment = canInClass(ctx, "comment").allowed;
  const { before } = await searchParams;
  const { posts, work, older, first } = await stream(
    c.id,
    typeof before === "string" ? before : undefined,
  );
  type Entry =
    | { at: Date; post: (typeof posts)[number]; set?: never }
    | { at: Date; set: (typeof work)[number]; post?: never };
  const entries = [
    ...posts.map((post): Entry => ({ at: post.createdAt, post })),
    ...work.map((set): Entry => ({ at: set.createdAt, set })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const when = (d: Date) => {
    const day = dayWord(d, now, timeZone);
    return `${day[0]!.toUpperCase()}${day.slice(1)}, ${clock(d, timeZone)}`;
  };
  const mayDelete = (authorId: string) =>
    !ctx.archived && (authorId === user.id || role !== "student");
  return (
    <div className="max-w-3xl space-y-8">
      {canPost && first ? (
        <PostForm action={postAction.bind(null, c.id)} unsentKey={`${user.id}:post:${c.id}`} />
      ) : null}
      {posts.length + work.length === 0 ? (
        <p className="text-text-2">
          Nothing here yet. Announcements from teachers{c.studentsCanPost ? " and students" : ""}{" "}
          show here.
        </p>
      ) : null}
      <ul className="divide-y divide-border-subtle" aria-label="Announcements">
        {entries.map(({ post: p, set }) =>
          set ? (
            <li key={set.id} className="py-4">
              <Link
                href={`/classes/${c.id}/assignments/${set.id}`}
                className="-mx-3 flex min-h-15 items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent">
                  <AppIcon name="work" size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium wrap-anywhere">{set.title}</span>
                  <span className="block text-sm text-text-2">
                    {set.dueAt ? dueText(set.dueAt, timeZone) : "New work, no due date"}
                  </span>
                </span>
                <AppIcon name="chevronRight" className="text-muted" />
              </Link>
            </li>
          ) : (
            <li key={p.id} className="py-6 first:pt-0">
              <article aria-label={`Post by ${p.author.name}`}>
                <div className="flex items-center gap-3">
                  <Avatar id={p.author.id} name={p.author.name} size={40} />
                  <p className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.author.name}</span>
                    <span className="block text-sm text-text-2">{when(p.createdAt)}</span>
                  </p>
                  {mayDelete(p.author.id) ? (
                    <form action={deletePostAction.bind(null, c.id, p.id)}>
                      <button
                        type="submit"
                        title="Delete post"
                        className="grid size-10 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                      >
                        <AppIcon name="trash" size={18} />
                        <span className="sr-only">Delete post</span>
                      </button>
                    </form>
                  ) : null}
                </div>
                <p className="mt-3 wrap-anywhere whitespace-pre-wrap">{p.body}</p>
                {p.comments.length > 0 ? (
                  <ul className="mt-4 space-y-3" aria-label="Class comments">
                    {p.comments.map((cm) => (
                      <li key={cm.id} className="flex gap-3">
                        <Avatar id={cm.author.id} name={cm.author.name} size={32} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-semibold">{cm.author.name}</span>
                            <span className="text-sm text-text-2">{when(cm.createdAt)}</span>
                            {mayDelete(cm.author.id) ? (
                              <form
                                action={deleteCommentAction.bind(null, c.id, cm.id)}
                                className="ml-auto"
                              >
                                <button
                                  type="submit"
                                  className="text-sm text-text-2 hover:text-danger"
                                >
                                  Delete
                                  <span className="sr-only"> comment by {cm.author.name}</span>
                                </button>
                              </form>
                            ) : null}
                          </div>
                          <p className="wrap-anywhere whitespace-pre-wrap">{cm.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {canComment ? (
                  <CommentForm action={commentAction.bind(null, c.id, p.id)} postId={p.id} />
                ) : null}
              </article>
            </li>
          ),
        )}
      </ul>
      {older || !first ? (
        <nav aria-label="More posts" className="flex flex-wrap gap-2.5">
          {!first ? (
            <Link href={`/classes/${c.id}`} className={buttonVariants({ variant: "secondary" })}>
              Newest posts
            </Link>
          ) : null}
          {older ? (
            <Link
              href={`/classes/${c.id}?before=${older}`}
              className={buttonVariants({ variant: "secondary" })}
            >
              Older posts
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
