import { headers } from "next/headers";
import { csv } from "@/server/assignments/rules";
import { gradebook } from "@/server/assignments/service";
import { audit } from "@/server/audit";
import { json } from "@/server/calls/http";
import { classForMember } from "@/server/classes/service";
import { destinationFor, getSession } from "@/server/session";

/**
 * The gradebook as CSV (ASG-06), for the class's teachers only. Also works in archived
 * classes, so teachers can keep their records. Cells are made safe for spreadsheets.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const view = await classForMember(id, session.user.id);
  if (!view || view.role === "student") return json({ error: "Not found." }, 404);
  const book = await gradebook(id);
  const rows: (string | number | null)[][] = [
    [
      "Student",
      "Email",
      ...book.assignments.map((a) => (a.points ? `${a.title} (out of ${a.points})` : a.title)),
    ],
    ...book.students.map((s) => [
      s.name,
      s.email,
      ...book.assignments.map((a) => {
        const c = book.cell(a.id, s.id);
        if (!c) return null;
        if (c.grade !== null) return c.grade;
        return c.state === "draft" ? null : c.late ? "Turned in late" : "Turned in";
      }),
    ]),
  ];
  await audit("grades_exported", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
  });
  const name =
    view.classroom.name
      .replace(/[^\w -]+/g, "")
      .trim()
      .slice(0, 60) || "class";
  return new Response(csv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name} grades.csv"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
