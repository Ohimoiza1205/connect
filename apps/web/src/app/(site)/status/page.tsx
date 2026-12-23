import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogoLoader } from "@/components/brand/logo";
import { CheckedAt } from "@/components/site/checked-at";
import { Badge, PageIntro, Section } from "@/components/site/page";
import { Sketch } from "@/components/site/sketch";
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
  operational: "All services are answering.",
  degraded: "Something is slower than usual.",
  down: "Something is not working right now.",
};

async function LiveStatus() {
  await connection(); // run the checks for each visitor, never from a build-time snapshot
  const status = await getSystemStatus();
  return (
    <>
      <p className="site-h2-stop" role="status">
        {overallText[status.overall]}
      </p>
      <CheckedAt at={status.checkedAt} />
      <ul className="mt-6 divide-y divide-border-subtle border-y border-border-subtle">
        {status.components.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-x-6 py-4">
            <div className="min-w-0">
              <p className="font-medium">{c.name}</p>
              <p className="text-sm text-muted">{c.detail}</p>
            </div>
            <span className="shrink-0">
              <Badge tone={stateTone[c.state]}>{stateLabel[c.state]}</Badge>
            </span>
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
        lead="Each service is checked for real when you open this page. Connect is still in testing, so this is the test version."
        mark={<Sketch of="status" />}
      />
      <Section>
        <Suspense fallback={<LogoLoader label="Checking services" className="items-start" />}>
          <LiveStatus />
        </Suspense>
      </Section>
    </>
  );
}
