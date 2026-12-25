import { isModRole } from "./roles";

type Listed = { name: string; me: boolean; role: string | undefined };

/** Letters without their accents, so that "Swie" finds "Świętopełk". */
const plain = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/gi, "l").toLowerCase();

/** You, the hosts, and then everyone by name: in a class of forty somebody is looked up. */
export function peopleInOrder<T extends Listed>(people: T[], find: string): T[] {
  const words = plain(find).split(/\s+/).filter(Boolean);
  const rank = (p: T) => (p.me ? 0 : isModRole(p.role) ? 1 : 2);
  return people
    .filter((p) => words.every((w) => plain(p.name).includes(w)))
    .sort(
      (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}
