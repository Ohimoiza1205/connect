"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { answerRequest, type GuardianAnswer } from "@/server/guardian";

const ANSWERS: Record<string, GuardianAnswer> = {
  approve: "approved",
  decline: "declined",
  not_parent: "not_parent",
};

export async function decideGuardianRequest(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const answer = ANSWERS[String(formData.get("decision"))];
  // An answer we do not know is never taken for a yes or a no.
  if (!answer || !(await answerRequest(token, answer, await headers()))) {
    redirect(`/guardian/${encodeURIComponent(token)}`);
  }
  redirect(`/guardian/done?result=${answer}`);
}
