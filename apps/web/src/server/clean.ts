/**
 * Postgres cannot store the zero character, and refuses the whole query. People never type it, so
 * it is dropped from everything on its way to the database: one place instead of every form.
 * Returns the same object when there is nothing to drop, which is nearly always.
 */
export function withoutZero<T>(value: T): T {
  if (typeof value === "string") {
    return (value.includes("\0") ? value.replaceAll("\0", "") : value) as T;
  }
  if (Array.isArray(value)) {
    let copy: unknown[] | null = null;
    value.forEach((v, i) => {
      const c = withoutZero(v);
      if (c !== v) (copy ??= [...value])[i] = c;
    });
    return (copy ?? value) as T;
  }
  // Only plain objects: dates, files and Prisma's own values stay as they are.
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    const from = value as Record<string, unknown>;
    let copy: Record<string, unknown> | null = null;
    for (const [k, v] of Object.entries(from)) {
      const c = withoutZero(v);
      if (c !== v) (copy ??= { ...from })[k] = c;
    }
    return (copy ?? value) as T;
  }
  return value;
}
