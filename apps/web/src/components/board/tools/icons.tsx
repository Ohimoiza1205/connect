/** Icons for the whiteboard's own tools, in the same stroke as the app's (components/app/icons). */
const PATHS = {
  plus: "M12 5v14M5 12h14",
  together:
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19c.4-3.200 2.500-5 5.500-5s5.100 1.800 5.500 5M16 5.300a3 3 0 0 1 0 5.400M17.500 14.400c1.700.7 2.800 2.300 3 4.600",
  formula: "M4.500 13 7 12l3 7L14.500 5H20",
  graph: "M5 4v15h15M7.500 15.500c3 0 3.500-8 6.500-8 2 0 2.500 2.500 5 2.500",
  table: "M4 5h16v14H4zM4 10h16M10 5v14M15 10v9M4 14.500h16",
  mind: "M9.500 12a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM15 5.500h5M15 12h5M15 18.500h5M9.500 12H15M9 10.500c2-1 3-5 6-5M9 13.500c2 1 3 5 6 5",
  flow: "M8 3.500h8v4.500H8zM12 8v3M12 11l4 3-4 3-4-3zM8 14H5v3.500M16 14h3v3.500M3 17.500h4v3H3zM17 17.500h4v3h-4z",
  stamp:
    "m12 4.500 2.300 4.800 5.200.7-3.800 3.600.9 5.200-4.600-2.500-4.600 2.500.9-5.200L4.500 10l5.200-.7z",
  slide: "M3.500 5h17v11h-17zM12 16v3M8.500 20h7M10.500 8.200v4.600l4-2.300z",
  cover:
    "M4 12c2-3.700 4.700-5.500 8-5.500s6 1.800 8 5.500c-2 3.700-4.700 5.500-8 5.500S6 15.700 4 12zM4.500 4.500l15 15",
  template: "M4 4.500h7v9H4zM13.500 4.500H20v5h-6.500zM13.500 12H20v7.500h-6.500zM4 16h7v3.500H4z",
  calculator:
    "M6 3.500h12v17H6zM9 7h6v3H9zM9 13.500h.01M12 13.500h.01M15 13.500h.01M9 17h.01M12 17h.01M15 17h.01",
  questions:
    "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.500 9.800a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100.9-1.100 1.700M12 16.700h.01",
  diagram: "M2.500 12H7M17 12h4.500M7 8.500h10v7H7z",
  lesson:
    "M12 6.500C10 5 7.500 4.500 4 4.500V18c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4.500c-3.500 0-6 .5-8 2zM12 6.500V20",
  paper: "M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h6",
  timer: "M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 9.500V13l2 1.500M10 3.500h4M12 3.500V6",
  vote: "M5 12.500 9.500 17 19 7",
  ideas:
    "M9.500 17.500h5M10.500 20.500h3M8.500 14.500C7 13.300 6 11.800 6 9.800a6 6 0 0 1 12 0c0 2-1 3.500-2.500 4.700-.6.5-1 1.200-1 2h-5c0-.8-.4-1.500-1-2z",
  follow:
    "M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM3.500 12C5.500 8 8.300 6 12 6s6.500 2 8.500 6c-2 4-4.800 6-8.500 6s-6.500-2-8.500-6z",
  tidy: "M4.500 15c1-6 3-9 5-8.500s0 6 2 6.500M14 14h6v6h-6z",
  back: "m14.500 6-6 6 6 6",
  close: "M6.500 6.500l11 11M17.500 6.500l-11 11",
} as const;
export type ToolIconName = keyof typeof PATHS;

export function ToolIcon({ name, size = 22 }: { name: ToolIconName; size?: number }) {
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
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
