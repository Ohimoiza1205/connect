import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { feedbackAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { FeedbackAnswer } from "@/components/admin/feedback-answer";
import { Empty, FRAME, PageTitle, Pages, Tabs, When } from "@/components/admin/ui";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback";
import { listFeedback } from "@/server/admin/feedback";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditView } from "@/server/audit";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Feedback" };

/** What people wrote with "Send feedback" (D-090). */
export default async function FeedbackPage({ searchParams }: PageProps<"/admin/feedback">) {
  const staff = await requireStaff("handle_feedback");
  await auditView("admin_viewed_feedback", staff.id, await headers());
  const params = await searchParams;
  const done = params.show === "done";
  const { rows, page, pages } = await listFeedback(done, Number(params.page) || 1);
  const link = canStaff(staff.role, "view_user_detail").allowed;
  return (
    <>
      <PageTitle title="Feedback" />
      <Tabs
        label="Feedback"
        tabs={[
          { href: "/admin/feedback", label: "New", on: !done },
          { href: "/admin/feedback?show=done", label: "Done", on: done },
        ]}
      />
      {rows.length === 0 ? (
        <Empty>{done ? "Nothing done yet." : "No new feedback."}</Empty>
      ) : (
        <ol className={FRAME}>
          {rows.map((f) => (
            <li
              key={f.id}
              className="grid gap-x-8 gap-y-4 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_26rem]"
            >
              <div className="min-w-0">
                <p className="text-sm text-text-2">
                  {f.user ? (
                    link ? (
                      <Link
                        href={`/admin/users/${f.user.id}`}
                        className="font-medium text-text hover:underline"
                      >
                        {f.user.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-text">{f.user.name}</span>
                    )
                  ) : (
                    "Without an account"
                  )}
                  {f.user?.isMinor ? ", under 18" : ""}, <When date={f.createdAt} />
                </p>
                <p className="mt-2 font-medium">{FEEDBACK_KINDS[f.kind as FeedbackKind]}</p>
                <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">{f.text}</p>
                <p className="mt-2 text-sm text-text-2">
                  On {f.page}, {f.browser === "Other" ? "browser not known" : f.browser}
                </p>
              </div>
              <div className="min-w-0">
                {done ? (
                  <>
                    {f.answer ? (
                      <div className="mb-3 rounded-md bg-surface px-4 py-3">
                        <p className="mb-1 text-sm text-text-2">Your answer</p>
                        <p className="break-words whitespace-pre-wrap">{f.answer}</p>
                      </div>
                    ) : null}
                    <ActionForm
                      action={feedbackAction}
                      submitLabel="Open again"
                      variant="secondary"
                      small
                    >
                      <input type="hidden" name="feedback" value={f.id} />
                      <input type="hidden" name="do" value="reopen" />
                    </ActionForm>
                  </>
                ) : (
                  <FeedbackAnswer id={f.id} name={f.user?.name ?? null} />
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      <Pages
        page={page}
        pages={pages}
        link={(n) => `/admin/feedback?${done ? "show=done&" : ""}page=${n}`}
        words={done ? undefined : ["Previous", "Next"]}
      />
    </>
  );
}
