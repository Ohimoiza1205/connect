/**
 * Connect's own app icons: one stroke weight, round ends and open shapes, drawn to sit beside
 * the ring in the logo. Decorative by default, so the text next to them carries the meaning.
 */
const PATHS = {
  home: "M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.6v-5.2H9.6V20H5a1 1 0 0 1-1-1z",
  messages: "M4.5 5.5h15v10.8h-8.2L7 20v-3.7H4.5z",
  meetings: "M3.5 7.2h11.8v9.6H3.5zM15.3 10.8l5.2-3v8.4l-5.2-3",
  classes:
    "M12 5.2 2.8 9.6 12 14l9.2-4.4zM6.6 11.6v4.6c1.5 1.3 3.3 2 5.4 2s3.900-.7 5.400-2v-4.600",
  boards:
    "M4 5h16v11.500H4zM8.500 20l1.500-3.500M15.500 20 14 16.500M8 12.500c1.600-4 2.900-4 3.700-1.600.6 1.900 1.700 1.700 4.300-2.400",
  calendar: "M4.500 6.500h15v13h-15zM4.500 10.500h15M8.500 4v4M15.500 4v4",
  bell: "M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10.200 20.500h3.600",
  search:
    "M10.800 17.100a6.300 6.300 0 1 0 0-12.600 6.300 6.300 0 0 0 0 12.600zM15.500 15.500 20 20",
  more: "M5 7h14M5 12h14M5 17h14",
  settings:
    "M5 8h7M16.500 8H19M5 16h2.500M12 16h7M14.250 10.250a2.250 2.250 0 1 0 0-4.500 2.250 2.250 0 0 0 0 4.500zM9.750 18.250a2.250 2.250 0 1 0 0-4.500 2.250 2.250 0 0 0 0 4.500z",
  signOut: "M13.500 4.500H5.500v15h8M10.500 12H20M16.800 8.500 20.300 12l-3.500 3.500",
  phone:
    "M6.200 4.500h3l1.500 4-2 1.500a10.500 10.500 0 0 0 5.300 5.300l1.500-2 4 1.500v3a1.700 1.700 0 0 1-1.800 1.700A14.800 14.800 0 0 1 4.500 6.300 1.700 1.700 0 0 1 6.200 4.500z",
  close: "m6 6 12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  chevronRight: "m9.500 6 6 6-6 6",
  chevronLeft: "m14.500 6-6 6 6 6",
  link: "M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  check: "m5 12.500 4.500 4.500L19 7.500",
  send: "M4.500 12 20 4.500 15.500 20l-3.700-6.200z",
  attach:
    "m19 11.500-7 7a4.600 4.600 0 0 1-6.500-6.500l7.400-7.400a3 3 0 0 1 4.300 4.300l-7.300 7.300a1.500 1.500 0 0 1-2.100-2.100l6.500-6.500",
  work: "M6 4h9l3.500 3.500V20H6zM9.500 11.500h5.500M9.500 15.500h5.500",
  help: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.700 9.700a2.400 2.400 0 1 1 3.500 2.100c-.8.45-1.200.9-1.200 1.800M12 16.600h.01",
  person:
    "M12 11.500a3.700 3.700 0 1 0 0-7.400 3.700 3.700 0 0 0 0 7.400zM4.800 20c.6-3.700 3.500-5.700 7.200-5.700s6.600 2 7.200 5.700",
  trash: "M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7",
  mic: "M12 14.500a3 3 0 0 0 3-3v-5a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zM6 11.500a6 6 0 0 0 12 0M12 17.500V21",
  clock: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2",
  play: "M8 5.500 18.500 12 8 18.500z",
  pause: "M8.500 6v12M15.500 6v12",
  reply: "M9.500 6.500 4.500 11l5 4.500M4.500 11H14a5.500 5.500 0 0 1 5.500 5.500V18",
  feedback: "M4.500 5.500h15v10.800h-8.200L7 20v-3.700H4.500zM8.500 9.300h7M8.500 12.500h4.500",
  more3: "M6 12h.01M12 12h.01M18 12h.01",
} as const;

export type AppIconName = keyof typeof PATHS;

export function AppIcon({
  name,
  size = 20,
  className,
}: {
  name: AppIconName;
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
      strokeWidth={name === "more3" ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
