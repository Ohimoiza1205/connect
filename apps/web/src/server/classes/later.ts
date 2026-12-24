import "server-only";
import { assignNow } from "../assignments/service";
import { db } from "../db";
import { classPeople } from "../notify/people";
import { notify } from "../notify/service";

/** Work and posts that give themselves to a class at a time its teacher chose (D-083). */

type Giving = { id: string; classId: string; title: string; classroom: { name: string } };

/** Gives work to its class and tells the students, once, whoever gets here first. */
export async function giveOut(a: Giving, actorId: string): Promise<boolean> {
  if (!(await assignNow(a.id))) return false;
  await notify(await classPeople(a.classId, "students"), {
    type: "assignment_new",
    title: `New assignment in ${a.classroom.name}: ${a.title}`,
    href: `/classes/${a.classId}/assignments/${a.id}`,
    actorId,
  });
  return true;
}

export async function tellOfPost(
  p: { classId: string; body: string; classroom: { name: string } },
  author: { id: string; name: string },
) {
  await notify(await classPeople(p.classId, "everyone"), {
    type: "class_post",
    title: `${author.name} posted in ${p.classroom.name}`,
    body: p.body,
    href: `/classes/${p.classId}`,
    actorId: author.id,
  });
}

/** Everything whose time has come. An archived class keeps it: nobody is there to read it. */
export async function giveOutWhatIsDue(now = new Date()) {
  const open = { classroom: { archivedAt: null } };
  const [work, posts] = await Promise.all([
    db().assignment.findMany({
      where: { publishedAt: null, publishAt: { lte: now }, ...open },
      select: {
        id: true,
        classId: true,
        title: true,
        authorId: true,
        classroom: { select: { name: true } },
      },
      orderBy: { publishAt: "asc" },
      take: 200,
    }),
    db().classPost.findMany({
      where: { sendAt: { lte: now }, ...open },
      select: {
        id: true,
        classId: true,
        body: true,
        author: { select: { id: true, name: true } },
        classroom: {
          select: {
            name: true,
            members: {
              where: { role: { not: "student" }, state: "active" },
              select: { userId: true },
            },
          },
        },
      },
      orderBy: { sendAt: "asc" },
      take: 200,
    }),
  ]);
  let given = 0;
  for (const a of work) if (await giveOut(a, a.authorId)) given++;
  for (const p of posts) {
    // Written by someone who no longer teaches here: it is not theirs to say any more.
    if (!p.classroom.members.some((m) => m.userId === p.author.id)) {
      await db().classPost.deleteMany({ where: { id: p.id, sendAt: { not: null } } });
      continue;
    }
    const mine = await db().classPost.updateMany({
      where: { id: p.id, sendAt: { lte: now } },
      data: { sendAt: null, createdAt: now },
    });
    if (mine.count !== 1) continue;
    await tellOfPost(p, p.author);
    given++;
  }
  return { given };
}
