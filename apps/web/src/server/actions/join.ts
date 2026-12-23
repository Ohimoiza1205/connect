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
  const typed = String(formData.get("code") ?? "");
  // The call in "Practise joining" on Help has a code that no real call can have.
  if (
    typed
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .endsWith("sundaycall")
  )
    return {
      error: "That code belongs to the practice call. Yours is in the message they sent you.",
    };
  const code = parseJoinInput(typed);
  if (!code)
    return {
      error:
        "That is not a meeting link or code. If someone sent you a link, tap it in their message.",
    };
  redirect(`/m/${code}`);
}
