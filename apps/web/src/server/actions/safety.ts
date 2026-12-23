"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import type { FormResult } from "@/components/classes/action-form";
import { audit } from "@/server/audit";
import { clip } from "@/server/classes/service";
import { REPORT_REASONS } from "@/server/messages/rules";
import { consume } from "@/server/rate";
import { blockPerson } from "@/server/safety/block";
import { fileReport, peopleMet, type ReportTarget } from "@/server/safety/report";
import { requireActiveUser } from "@/server/session";

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** Block or report someone from the page that lists everyone this person met (COM-05, D-063). */
export async function blockOrReportAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user } = await requireActiveUser();
  const who = text(fd, "who");
  const report = text(fd, "do") !== "block";
  const block = !report || fd.get("block") === "on";
  const reason = text(fd, "reason");
  if (!who) return { error: "Choose who it is about." };
  if (report && !Object.hasOwn(REPORT_REASONS, reason)) return { error: "Choose what is wrong." };

  let target: ReportTarget;
  let place: string | null;
  let name: string;
  if (who === "other") {
    name = clip(text(fd, "name"), 120) ?? "";
    if (!name) return { error: "Write who it is about: a name, or what they called themselves." };
    if (!report) return { error: "Only someone in the list can be blocked." };
    target = { typed: name };
    place = null;
  } else {
    // Only people they really met. Anything else gets the same words, so that this form cannot be
    // used to find out who is on Connect.
    const met = (await peopleMet(user)).find((m) => m.key === who);
    if (!met) return { error: "This could not be sent. Load the page again, or write to us." };
    target = who.startsWith("u:") ? { userId: who.slice(2) } : { guest: met.name };
    place = met.place;
    name = met.name;
  }
  if (report) {
    if (!(await consume(`report:${user.id}`, 10, 3600))) {
      return { error: "You have sent many reports. Please wait an hour." };
    }
    await fileReport({
      reporter: { userId: user.id },
      target,
      place,
      reason,
      details: clip(text(fd, "details"), 2000),
      includeMessages: fd.get("include") === "on",
    });
  }
  const targetId = "userId" in target ? target.userId : undefined;
  if (block && targetId) await blockPerson(user.id, targetId, true);
  await audit(report ? "user_reported" : "user_blocked", {
    actorId: user.id,
    targetId,
    headers: await headers(),
  });
  revalidatePath("/", "layout");
  const blocked = block && targetId ? " They are blocked too." : "";
  return {
    ok: report
      ? `Thank you. Your report about ${name} was sent to the Connect team.${blocked}`
      : `${name} is blocked. They cannot message, call or invite you, and they are not told.`,
    at: Date.now(),
  };
}
