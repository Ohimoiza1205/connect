import type { Metadata } from "next";
import { KeepDrawing } from "@/components/board/keep-drawing";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Keep your drawing" };

/** Where a drawing from the home page becomes a whiteboard, once its owner says so (D-044). */
export default async function KeepDrawingPage() {
  await requireActiveUser();
  return <KeepDrawing />;
}
