export type Zone = { id: string; label: string };

/** Every time zone by the name people know it by: "Chicago, Central Time". */
export function zones(ids = Intl.supportedValuesOf("timeZone")): Zone[] {
  return ids
    .map((id) => {
      const city = id.split("/").at(-1)!.replaceAll("_", " ");
      let name = "";
      try {
        name =
          new Intl.DateTimeFormat("en-US", { timeZone: id, timeZoneName: "longGeneric" })
            .formatToParts(new Date())
            .find((p) => p.type === "timeZoneName")?.value ?? "";
      } catch {
        // An older engine: the city is enough.
      }
      // "Paris Time" beside "Paris" says nothing new.
      return { id, label: !name || name.includes(city) ? city : `${city}, ${name}` };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
}

let all: Zone[] | undefined;
/** The list for a menu, with the person's own zone in it even when it has another spelling. */
export function zoneChoices(own?: string | null): Zone[] {
  all ??= zones();
  return own && !all.some((z) => z.id === own) ? [...zones([own]), ...all] : all;
}
