"use client";
import type { Zone } from "@/lib/zones";
import { useEffect, useState } from "react";
import { handedOver, handOver, type Plan } from "@/lib/plan-line";
import type { Pickable } from "./invite-people";
import { MeetingForm, type MeetingFormValues } from "./meeting-form";

/**
 * A new meeting, filled in with what was typed in search. A name is picked only when it fits
 * exactly one person; the others are named, so nobody is invited by guessing.
 */
export function PlannedForm({
  values,
  ...rest
}: {
  values: MeetingFormValues;
  timeZones: Zone[];
  people: Pickable[];
}) {
  const [plan] = useState<Plan | null>(handedOver);
  useEffect(() => handOver(null), []);
  if (!plan) return <MeetingForm values={values} {...rest} />;
  const picked: Pickable[] = [];
  const unsure: string[] = [];
  for (const name of plan.who) {
    const n = name.toLowerCase();
    const exact = rest.people.filter((p) => p.name.toLowerCase() === n);
    const fits = exact.length
      ? exact
      : rest.people.filter((p) => p.name.toLowerCase().split(" ").includes(n));
    if (fits.length !== 1) unsure.push(name);
    else if (!picked.includes(fits[0]!)) picked.push(fits[0]!);
  }
  return (
    <>
      {unsure.length > 0 ? (
        <p role="status" className="rounded-md bg-warning-subtle px-3 py-2">
          Choose {unsure.join(" and ")} yourself below: that name fits nobody you know, or more than
          one person.
        </p>
      ) : null}
      <MeetingForm
        {...rest}
        values={{
          ...values,
          keep: values.keep && { ...values.keep, fresh: "*" },
          title: plan.title,
          date: plan.date,
          time: plan.time,
          durationMin: plan.durationMin,
          picked,
        }}
      />
    </>
  );
}
