import type { Metadata } from "next";
import { setBrakeAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField } from "@/components/admin/fields";
import { FRAME, PageTitle, SETTING_ROW, Status, When } from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { listBrakes, type BrakeKey } from "@/server/brakes";

export const metadata: Metadata = { title: "Pause features" };

const BUTTONS: Record<BrakeKey, { stop: string; start: string }> = {
  signups: { stop: "Pause new accounts", start: "Allow new accounts" },
  guests: { stop: "Pause guests", start: "Let guests in again" },
};

/** Things to stop for everyone while abuse is going on (D-050). */
export default async function BrakesPage() {
  await requireStaff("pull_brakes");
  const brakes = await listBrakes();
  return (
    <>
      <PageTitle title="Pause features">
        Stops something for everyone at once, until you end it. Everything else keeps working.
      </PageTitle>
      <ul className={`${FRAME} max-w-5xl`}>
        {brakes.map((b) => (
          <li key={b.key} className={SETTING_ROW}>
            <div>
              <h2 className="text-[1.0625rem] font-semibold">{b.title}</h2>
              <p className="mt-1.5 text-sm">
                <Status tone={b.active ? "paused" : "ok"}>
                  <span className="font-medium">{b.active ? "Paused" : "On"}</span>
                  {b.active && b.changedAt ? (
                    <span className="font-normal text-text-2">
                      {" "}
                      since <When date={b.changedAt} />
                    </span>
                  ) : null}
                </Status>
              </p>
              {b.active && b.reason ? <p className="mt-1 text-text-2">{b.reason}</p> : null}
              <p className="mt-3 max-w-prose text-sm text-text-2">
                {b.active ? "While paused: " : "If you pause it: "}
                {b.stops}
              </p>
            </div>
            <ActionForm
              // A new form for each state, so an old reason and message do not linger.
              key={`${b.key}-${b.active}`}
              action={setBrakeAction}
              submitLabel={b.active ? BUTTONS[b.key].start : BUTTONS[b.key].stop}
              variant={b.active ? "primary" : "danger"}
            >
              <input type="hidden" name="key" value={b.key} />
              <input type="hidden" name="on" value={b.active ? "0" : "1"} />
              <ReasonField id={`reason-${b.key}`} optional />
            </ActionForm>
          </li>
        ))}
      </ul>
    </>
  );
}
