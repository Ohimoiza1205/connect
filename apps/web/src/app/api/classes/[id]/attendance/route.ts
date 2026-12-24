import { headers } from "next/headers";
import { csv } from "@/server/assignments/rules";
import { audit } from "@/server/audit";
import { json } from "@/server/calls/http";
import { attendance } from "@/server/classes/attendance";
import { classForMember } from "@/server/classes/service";
import { getActiveSession } from "@/server/session";

/** Who came to which class meeting, as CSV, for the class's teachers only (D-081). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const view = await classForMember(id, session.user.id);
  if (!view || view.role === "student") return json({ error: "Not found." }, 404);
  const { days, students } = await attendance(view.classroom);
  await audit("attendance_exported", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
  });
  const name =
    view.classroom.name
      .replace(/[^\w -]+/g, "")
      .trim()
      .slice(0, 60) || "class";
  return new Response(
    csv([
      ["Student", "Email", ...days],
      ...students.map((s) => [
        s.name,
        s.email,
        ...s.came.map((c, i) => (c ? "Yes" : s.could[i] ? "No" : null)),
      ]),
    ]),
    {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${name} attendance.csv"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}
