"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { FormResult } from "@/components/classes/action-form";
import { normaliseEmail } from "@/server/crypto";
import { notMyChild, restorePermission, withdrawPermission } from "@/server/guardian";
import { clientIp } from "@/server/ip";
import { log, errorText } from "@/server/ops/log";
import {
  closeParentPage,
  openParentPage,
  parentEmail,
  sendParentLink,
} from "@/server/parent-access";

export async function askForParentLink(_prev: FormResult, form: FormData): Promise<FormResult> {
  const email = z.email().safeParse(normaliseEmail(String(form.get("email") ?? "")));
  if (!email.success) return { error: "Please enter a valid email address." };
  const ip = clientIp(await headers());
  // After the answer, so that neither its words nor its time say whether the address is known.
  after(async () => {
    try {
      await sendParentLink(email.data, ip);
    } catch (error) {
      log("error", "parent_link_failed", { error: errorText(error) });
    }
  });
  return {
    ok: `If ${email.data} gave permission for a child, a link is on its way. It works for 30 minutes.`,
  };
}

export async function openParentPageAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  if (!(await openParentPage(token))) redirect(`/parent/${encodeURIComponent(token)}`);
  redirect("/parent");
}

export async function closeParentPageAction() {
  await closeParentPage();
  redirect("/parent");
}

const CHANGES = { withdraw: withdrawPermission, restore: restorePermission, notMine: notMyChild };

/** Every change asks again who is there: the page may have been open for an hour. */
export async function changePermission(kind: keyof typeof CHANGES, requestId: string) {
  const email = await parentEmail();
  const change = Object.hasOwn(CHANGES, kind) ? CHANGES[kind] : null;
  if (email && change) await change(email, String(requestId), await headers());
  redirect("/parent");
}
