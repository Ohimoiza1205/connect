/**
 * Admin's icons, in the same hand as the app's own (`components/app/icons.tsx`): one stroke weight
 * and round ends. Decorative: the words beside them carry the meaning.
 */
const PATHS = {
  today:
    "M5 5.500h14v14H5zM5 9.700h14M8.700 3.700v3.600M15.300 3.700v3.600M9 14.600l2.200 2.200 3.900-4.200",
  people:
    "M9 11.300a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM2.800 19c.5-3.300 3-5 6.200-5s5.700 1.700 6.200 5M15.500 5a3.200 3.200 0 0 1 0 6M17.600 14.400c2 .6 3.300 2.200 3.600 4.600",
  joining:
    "M10 11.300a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM3.500 19c.5-3.300 3.200-5 6.500-5 1.500 0 2.900.4 4 1.100M18 13.500v6M15 16.500h6",
  reports: "M5.500 20.500v-16M5.500 5.200h12.300l-2.600 4 2.600 4H5.500",
  usage: "M4 20h16M6.500 16.500v-5M12 16.500v-10M17.500 16.500v-7",
  live: "M3.500 7.200h11.800v9.600H3.500zM15.300 10.800l5.200-3v8.400l-5.200-3",
  operations: "M3 12.500h4l2.500-6.500 4.500 12 2.500-5.500H21",
  pause: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM10 9v6M14 9v6",
  security:
    "M12 3.800 5 6.300v5.200c0 4.300 2.900 7.300 7 8.800 4.100-1.500 7-4.500 7-8.800V6.300zM9 12l2.200 2.200L15.200 10",
  audit: "M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01",
  legal: "M6 3.800h8.500L18 7.300v12.900H6zM9 11h6M9 14.500h6",
  staff:
    "M4 6.500h16v12H4zM9 13a1.900 1.900 0 1 0 0-3.800A1.900 1.900 0 0 0 9 13zM6.300 16c.4-1.200 1.400-1.900 2.700-1.900s2.300.7 2.700 1.900M14.500 10.500h3M14.500 13.500h3",
  settings:
    "M5 8h7M16.500 8H19M5 16h2.500M12 16h7M14.250 10.250a2.250 2.250 0 1 0 0-4.500 2.250 2.250 0 0 0 0 4.500zM9.750 18.250a2.250 2.250 0 1 0 0-4.500 2.250 2.250 0 0 0 0 4.500z",
  menu: "M5 7h14M5 12h14M5 17h14",
  search:
    "M10.800 17.100a6.300 6.300 0 1 0 0-12.600 6.300 6.300 0 0 0 0 12.600zM15.500 15.500 20 20",
  signOut: "M13.500 4.500H5.500v15h8M10.500 12H20M16.800 8.500 20.300 12l-3.500 3.500",
  next: "m9.500 6 6 6-6 6",
  urgent: "M12 4 2.800 19.500h18.400zM12 10v4.500M12 17h.01",
  notice: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 11.500v4.500M12 8.200h.01",
  check:
    "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM8.200 12.300l2.600 2.600 5-5.300",
  down: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.300 9.300l5.400 5.400M14.700 9.300l-5.400 5.400",
  unknown: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM8.500 12h7",
  download: "M12 4.500v10.500M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14",
} as const;

export type AdminIconName = keyof typeof PATHS;

export function AdminIcon({
  name,
  size = 20,
  className,
}: {
  name: AdminIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
