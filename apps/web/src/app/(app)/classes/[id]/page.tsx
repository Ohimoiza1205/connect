import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { CommentForm, PostForm } from "@/components/classes/forms";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { clock, dayWord } from "@/lib/relative-time";
import {
  commentAction,
  deleteCommentAction,
  deletePostAction,
  postAction,
} from "@/server/actions/classes";
import { classForMember, dueNext, postsForLater, stream } from "@/server/classes/service";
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
  const [{ posts, work, older, first }, next, waiting] = await Promise.all([
    stream(c.id, typeof before === "string" ? before : undefined),
    ctx.archived || before ? [] : dueNext(c.id, role === "student" ? user.id : null),
    ctx.archived || before || role === "student" ? [] : postsForLater(c.id, user.id),
  ]);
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
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8",
        next.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_19rem]" : "max-w-3xl",
      )}
    >
      {next.length > 0 ? (
        <section
          aria-labelledby="due-h"
          className="self-start lg:col-start-2 lg:row-start-1 lg:rounded-xl lg:bg-surface lg:p-5"
        >
          <h2 id="due-h" className="text-lg font-semibold tracking-tight">
            Due next
          </h2>
          <ul className="mt-1">
            {next.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/classes/${c.id}/assignments/${a.id}`}
                  className="-mx-3 flex min-h-14 items-center gap-3 rounded-md px-3 py-2 hover:bg-surface lg:hover:bg-border-subtle"
                >
                  <span className="grid w-10 lg:hidden shrink-0 place-items-center text-accent">
                    <AppIcon name="work" size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium wrap-anywhere">{a.title}</span>
                    <span className="block text-sm text-text-2">{when(a.dueAt!)}</span>
                  </span>
                  <AppIcon name="chevronRight" className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
        {canPost && first ? (
          <PostForm
            action={postAction.bind(null, c.id)}
            unsentKey={`${user.id}:post:${c.id}`}
            mayWait={role !== "student"}
          />
        ) : null}
        {waiting.length > 0 ? (
          <section aria-labelledby="later-h">
            <h2 id="later-h" className="text-lg font-semibold tracking-tight">
              Not posted yet
            </h2>
            <ul className="mt-1 divide-y divide-border-subtle">
              {waiting.map((p) => (
                <li key={p.id} className="flex items-start gap-3 py-3">
                  <p className="min-w-0 flex-1">
                    <span className="block text-sm text-text-2">{when(p.sendAt!)}</span>
                    <span className="block wrap-anywhere whitespace-pre-wrap">{p.body}</span>
                  </p>
                  <ConfirmDelete
                    action={deletePostAction.bind(null, c.id, p.id)}
                    label="Delete post"
                    question="Delete this before it is posted?"
                    className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                  >
                    <AppIcon name="trash" size={18} />
                  </ConfirmDelete>
                </li>
              ))}
            </ul>
          </section>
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
              // Several pieces of work in a row read as one block.
              <li key={set.id} className="work py-1.5 [&:has(+.work)]:border-b-0">
                <Link
                  href={`/classes/${c.id}/assignments/${set.id}`}
                  className="-mx-3 flex min-h-11 flex-wrap items-center gap-x-3 rounded-lg px-3 py-1.5 text-text-2 hover:bg-surface"
                >
                  <span className="grid w-10 shrink-0 place-items-center">
                    <AppIcon name="work" size={22} />
                  </span>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    New work: <span className="font-medium text-text">{set.title}</span>
                  </span>
                  <span className="text-sm max-sm:hidden">{when(set.createdAt)}</span>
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
                      <ConfirmDelete
                        action={deletePostAction.bind(null, c.id, p.id)}
                        label="Delete post"
                        question="Delete this post and its comments for the whole class?"
                        className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                      >
                        <AppIcon name="trash" size={18} />
                      </ConfirmDelete>
                    ) : null}
                  </div>
                  <div className="mt-1 sm:ml-[3.25rem]">
                    <p className="wrap-anywhere whitespace-pre-wrap max-sm:mt-3">{p.body}</p>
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
                                  <ConfirmDelete
                                    action={deleteCommentAction.bind(null, c.id, cm.id)}
                                    label={`Delete comment by ${cm.author.name}`}
                                    question="Delete this comment for the whole class?"
                                    className="ml-auto min-h-8 text-sm text-text-2 hover:text-danger"
                                  >
                                    Delete
                                  </ConfirmDelete>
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
                  </div>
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
    </div>
  );
}
