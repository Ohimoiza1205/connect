import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommentForm, PostForm } from "@/components/classes/forms";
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
export default async function StreamPage({ params }: { params: Promise<{ id: string }> }) {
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
  const posts = await stream(c.id);
  const fmt = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: user.timeZone ?? "UTC",
  });
  const mayDelete = (authorId: string) =>
    !ctx.archived && (authorId === user.id || role !== "student");
  return (
    <div className="space-y-6">
      {canPost ? <PostForm action={postAction.bind(null, c.id)} /> : null}
      {posts.length === 0 ? (
        <p className="text-sm text-text-2">
          Nothing here yet. Announcements from teachers{c.studentsCanPost ? " and students" : ""}{" "}
          show here.
        </p>
      ) : null}
      <ul className="space-y-4" aria-label="Announcements">
        {posts.map((p) => (
          <li key={p.id} className="rounded-lg border border-border-subtle px-4 py-3">
            <article aria-label={`Post by ${p.author.name}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <span className="font-semibold">{p.author.name}</span>{" "}
                  <span className="text-muted">{fmt.format(p.createdAt)}</span>
                </p>
                {mayDelete(p.author.id) ? (
                  <form action={deletePostAction.bind(null, c.id, p.id)}>
                    <button type="submit" className="text-sm text-text-2 hover:text-danger">
                      Delete post
                    </button>
                  </form>
                ) : null}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words">{p.body}</p>
              {p.comments.length > 0 ? (
                <ul
                  className="mt-3 space-y-2 border-t border-border-subtle pt-3"
                  aria-label="Class comments"
                >
                  {p.comments.map((cm) => (
                    <li key={cm.id} className="text-sm">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-semibold">{cm.author.name}</span>
                        <span className="text-muted">{fmt.format(cm.createdAt)}</span>
                        {mayDelete(cm.author.id) ? (
                          <form
                            action={deleteCommentAction.bind(null, c.id, cm.id)}
                            className="ml-auto"
                          >
                            <button type="submit" className="text-text-2 hover:text-danger">
                              Delete<span className="sr-only"> comment by {cm.author.name}</span>
                            </button>
                          </form>
                        ) : null}
                      </div>
                      <p className="whitespace-pre-wrap break-words text-text-2">{cm.body}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {canComment ? (
                <CommentForm action={commentAction.bind(null, c.id, p.id)} postId={p.id} />
              ) : null}
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
