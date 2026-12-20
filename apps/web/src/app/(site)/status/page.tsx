import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogoLoader } from "@/components/brand/logo";
import { Badge, PageIntro, Section } from "@/components/site/page";
import { getSystemStatus, type ComponentState, type SystemStatus } from "@/server/status";

export const metadata: Metadata = {
  title: "System status",
  description: "Live status of Connect's services, checked when you load the page.",
};

const stateLabel: Record<ComponentState, string> = {
  operational: "Operational",
  degraded: "Slow",
  down: "Down",
  not_launched: "Not launched",
};

const stateTone = {
  operational: "success",
  degraded: "warning",
  down: "danger",
  not_launched: "neutral",
} as const;

const overallText: Record<SystemStatus["overall"], string> = {
  operational: "Everything that is live is working.",
  degraded: "Something is slower than usual.",
  down: "Something is not working right now.",
};

async function LiveStatus() {
  await connection(); // run the checks for each visitor, never from a build-time snapshot
  const status = await getSystemStatus();
  const checked = new Date(status.checkedAt);
  return (
    <>
      <p className="text-lg font-medium" role="status">
        {overallText[status.overall]}
      </p>
      <p className="mt-1 text-sm text-muted">
        Checked <time dateTime={status.checkedAt}>{checked.toUTCString()}</time>.
      </p>
      <ul className="mt-6 max-w-3xl divide-y divide-border-subtle border-y border-border-subtle">
        {status.components.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3"
          >
            <div>
              <p className="font-medium">{c.name}</p>
              <p className="text-sm text-muted">{c.detail}</p>
            </div>
            <Badge tone={stateTone[c.state]}>{stateLabel[c.state]}</Badge>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function StatusPage() {
  return (
    <>
      <PageIntro
        title="System status"
        lead="Each live service is checked when you open this page. Parts of Connect that are not built yet are listed as not launched."
      />
      <Section>
        <Suspense fallback={<LogoLoader label="Checking services" className="items-start" />}>
          <LiveStatus />
        </Suspense>
        <p className="mt-6 max-w-3xl text-sm text-muted">
          Incident history and email alerts will be added when Connect has users to inform.
        </p>
      </Section>
    </>
  );
}
