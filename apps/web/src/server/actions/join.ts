"use server";
import { redirect } from "next/navigation";
import { parseJoinInput } from "@/server/meetings/code";

export type WebsiteJoinState = { error?: string };

/**
 * Join box on the public website. Anyone can open a meeting link (guests wait in the lobby,
 * D-025), so this needs no account: it only turns a pasted link or code into the meeting page.
 */
export async function joinFromWebsite(
  _prev: WebsiteJoinState,
  formData: FormData,
): Promise<WebsiteJoinState> {
  const code = parseJoinInput(String(formData.get("code") ?? ""));
  if (!code) return { error: "Enter a meeting link, or a code like abc-defg-hij." };
  redirect(`/m/${code}`);
}
