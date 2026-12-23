import { firstName } from "./names";
import { planFrom } from "./plan-line";

/**
 * Hears a to-do in an ordinary sentence: "Maya will bring the slides by Friday". Works on this
 * device with plain rules, and only when the line starts with someone who is here.
 */
export type TodoLine = { ownerId: string; text: string; dueOn: string | null };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function todoFrom(
  line: string,
  people: { id: string; name: string }[],
  meId: string,
  now: { date: string; time: string },
): TodoLine | null {
  const said = line.trim().replace(/\s+/g, " ");
  const names: { id: string; name: string }[] = [
    { id: meId, name: "I" },
    ...people.flatMap((p) => {
      const first = firstName(p.name);
      const shared = people.filter((o) => firstName(o.name) === first).length > 1;
      return shared || first === p.name ? [p] : [p, { id: p.id, name: first }];
    }),
  ];
  for (const n of names) {
    const m = new RegExp(
      `^${escape(n.name)}(?:(?:'ll| will| to| should| needs to)[ :]+|: *)(.+)$`,
      "i",
    ).exec(said);
    if (!m) continue;
    const { text, dueOn } = dueIn(m[1]!, now);
    return text ? { ownerId: n.id, text: text[0]!.toUpperCase() + text.slice(1), dueOn } : null;
  }
  return null;
}

/** Takes "by Friday", "tomorrow" or "before 5 January" off the end. */
export function dueIn(
  line: string,
  now: { date: string; time: string },
): { text: string; dueOn: string | null } {
  const m = /^(.+?) (?:(?:by|before|on|due) (.+)|(today|tonight|tomorrow))\.?$/i.exec(line.trim());
  const when = m?.[2] ?? m?.[3];
  const plan = when ? planFrom(when.replace(/^tonight$/i, "today"), now) : null;
  // Only when nothing but a day is left: "on the board" and "by hand" are not days.
  if (!m || !plan || plan.sure || plan.title || plan.who.length) {
    return { text: line.trim(), dueOn: null };
  }
  return { text: m[1]!, dueOn: plan.date };
}
