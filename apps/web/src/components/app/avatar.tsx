import { cn } from "@/lib/cn";
import { PersonPhoto } from "./person-photo";
import { classLetters, initialsOf, isDeep, pairFor } from "@/lib/person-colour";

/** A person's initials on their own colour, or their photo when they added one. Decorative: the name is always written beside it. */
export function Avatar({
  id,
  name,
  size = 40,
  className,
}: {
  id: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const pair = pairFor(id);
  const [bg, fg] = isDeep(id) ? ["fg", "bg"] : ["bg", "fg"];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold select-none",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: `var(--pair-${pair}-${bg})`,
        color: `var(--pair-${pair}-${fg})`,
      }}
    >
      {initialsOf(name)}
      <PersonPhoto id={id} />
    </span>
  );
}

/** The same idea for a class: a square tile with its first letters. */
export function ClassTile({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const pair = pairFor(id);
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-lg font-semibold select-none"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.34),
        background: `var(--pair-${pair}-bg)`,
        color: `var(--pair-${pair}-fg)`,
      }}
    >
      {classLetters(name)}
    </span>
  );
}
