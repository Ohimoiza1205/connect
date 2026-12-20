import type { Metadata } from "next";
import { saveFlag } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { FlagFields } from "@/components/admin/flag-fields";
import { PageTitle, Section, When } from "@/components/admin/ui";
import { Badge } from "@/components/site/page";
import { requireStaff } from "@/server/admin/staff-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Feature flags" };

export default async function FlagsPage() {
  await requireStaff("manage_flags");
  const flags = await db().featureFlag.findMany({
    orderBy: { key: "asc" },
    include: {
      changes: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, createdAt: true, after: true },
      },
    },
  });
  return (
    <>
      <PageTitle title="Feature flags">
        Switch unfinished features on for a share of people, or for named accounts, without a new
        release. Every change is kept in the history below each flag.
      </PageTitle>
      {flags.length === 0 ? (
        <p className="text-sm text-text-2">
          No flags yet. Features add their flags as they are built.
        </p>
      ) : null}
      <div className="space-y-10">
        {flags.map((f) => (
          <section
            key={f.key}
            aria-labelledby={`flag-${f.key}`}
            className="border-t border-border-subtle pt-4"
          >
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 id={`flag-${f.key}`} className="font-mono text-base font-semibold">
                {f.key}
              </h2>
              <Badge tone={f.enabled ? "success" : "neutral"}>
                {f.enabled
                  ? `On for ${f.percentage}%${f.userIds.length ? ` and ${f.userIds.length} named` : ""}`
                  : "Off"}
              </Badge>
            </div>
            <ActionForm
              action={saveFlag}
              submitLabel="Save flag"
              variant="secondary"
              className="max-w-xl space-y-4"
            >
              <input type="hidden" name="mode" value="edit" />
              <FlagFields flag={f} prefix={f.key} />
            </ActionForm>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-text-2">History</summary>
              <ul className="mt-2 space-y-1">
                {f.changes.map((c) => (
                  <li key={c.id}>
                    <When date={c.createdAt} />: {JSON.stringify(c.after)}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        ))}
      </div>
      <Section title="New flag">
        <ActionForm action={saveFlag} submitLabel="Create flag" className="max-w-xl space-y-4">
          <input type="hidden" name="mode" value="create" />
          <FlagFields prefix="new" />
        </ActionForm>
      </Section>
    </>
  );
}
