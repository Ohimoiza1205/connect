import type { Metadata } from "next";
import Link from "next/link";
import { BlockOrReport } from "@/components/safety/report-person";
import { blockOrReportAction } from "@/server/actions/safety";
import { REPORT_REASONS } from "@/server/messages/rules";
import { peopleMet } from "@/server/safety/report";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Block or report someone" };

/** One place to block or report anyone this person met, wherever that was (COM-05, D-063). */
export default async function ReportPage({ searchParams }: PageProps<"/report">) {
  const { user } = await requireActiveUser();
  const { who } = await searchParams;
  return (
    <section aria-labelledby="report-h" className="max-w-xl">
      <h1 id="report-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Block or report someone
      </h1>
      <p className="mt-2 text-text-2">
        A person at Connect reads every report. The person you report is not told. If someone is in
        danger now, call your local emergency number first.
        {user.isMinor ? " It also helps to tell a parent or a teacher you trust." : ""}
      </p>
      <BlockOrReport
        action={blockOrReportAction}
        people={(await peopleMet(user)).map(({ key, name, where }) => ({ key, name, where }))}
        chosen={typeof who === "string" ? `u:${who}` : null}
        reasons={REPORT_REASONS}
      />
      <p className="mt-8 text-sm text-text-2">
        You can undo a block in{" "}
        <Link href="/settings/privacy" className="text-accent underline">
          Settings, Privacy and data
        </Link>
        .
      </p>
    </section>
  );
}
