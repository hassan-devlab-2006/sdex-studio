import type { ReactNode } from "react";

const paths: Record<string, ReactNode> = {
  page: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /></>,
  section: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /></>,
  box: <><rect x="4" y="5" width="16" height="14" rx="2" strokeDasharray="3 2" /></>,
  row: <><path d="M4 6h6M4 12h16M4 18h10" /><circle cx="18" cy="6" r="1.6" /></>,
  stack: <><rect x="6" y="3" width="12" height="5" rx="1" /><rect x="6" y="10" width="12" height="5" rx="1" /><rect x="6" y="17" width="12" height="3" rx="1" /></>,
  grid: <><rect x="3.5" y="4" width="7" height="7" rx="1" /><rect x="13.5" y="4" width="7" height="7" rx="1" /><rect x="3.5" y="13" width="7" height="7" rx="1" /><rect x="13.5" y="13" width="7" height="7" rx="1" /></>,
  card: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9h17" /></>,
  text: <><path d="M5 6h14M12 6v12M9 18h6" /></>,
  heading: <><path d="M5 5v14M19 5v14M5 12h14" /></>,
  button: <><rect x="3" y="8" width="18" height="8" rx="4" /></>,
  badge: <><path d="M4 9h9M4 15h5" /><rect x="15" y="11" width="5" height="4" rx="2" /></>,
  input: <><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M7 12h4" /></>,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4.5 17l4.5-4 3.5 3 3-2.5 4 3.5" /></>,
  divider: <><path d="M4 12h16" /><path d="M6 8h12M6 16h12" opacity="0.35" /></>,
  chart: <><path d="M4 19V5M4 19h16" /><path d="M7 15l3.5-4 3 2.5L20 7" /></>,
  table: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M3.5 14.5h17M9 9.5v10" /></>,
  modal: <><rect x="3.5" y="4.5" width="13" height="10" rx="1.6" /><rect x="8" y="9" width="12.5" height="10" rx="1.6" /></>,
  tabs: <><path d="M4 6h5M10 6h10M4 12h5M10 12h10M4 18h5M10 18h10" /><path d="M4 3.5v5" strokeWidth="2" /></>,
  dropdown: <><rect x="3.5" y="7" width="17" height="10" rx="2" /><path d="M14 12h3M15.5 10.5L17 12l-1.5 1.5" /></>,
  stat: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M7 10h5M7 14h8" /></>,
  chevron: <><path d="M9 6l6 6-6 6" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></>,
  components: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.2" /></>,
  theme: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17M3.5 12h17" /></>,
  trash: <><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></>,
  up: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
  down: <><path d="M12 5v14M6 13l6 6 6-6" /></>,
  export: <><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></>,
  save: <><path d="M5 4h11l3 3v13H5z" /><path d="M8 4v6h8V4M8 20v-6h8v6" /></>,
  preview: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" /><circle cx="12" cy="12" r="2.6" /></>,
  desktop: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16v4" /></>,
  tablet: <><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M11 18h2" /></>,
  mobile: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 5h2" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  check: <><path d="M5 12.5l5 5L20 6.5" /></>,
  drag: <><path d="M8 10l4-4 4 4M8 14l4 4 4-4" /></>,
  agents: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5" /><path d="M16 5.5a3 3 0 010 5.8M17.5 14.5c2 .6 3 2.4 3 4.5" /></>,
  settings: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3.5v2.2M12 18.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" /></>,
  projects: <><path d="M3 7.5A1.5 1.5 0 014.5 6h4l2 2.5h7A1.5 1.5 0 0119 10v8a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 013 18V7.5z" /></>,
  library: <><rect x="4" y="4" width="6" height="16" rx="1" /><rect x="12" y="4" width="8" height="7" rx="1" /><rect x="12" y="13" width="8" height="7" rx="1" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 113.2 2.4c-.6.2-.8.6-.8 1.2v.4" /><path d="M12 16.6v.2" /></>,
  bell: <><path d="M6 9a6 6 0 1112 0c0 4 1.5 5 1.5 5h-15S6 13 6 9z" /><path d="M10 18a2 2 0 004 0" /></>,
};

export function Icon({
  name,
  size = 16,
  className = "",
  strokeWidth = 1.6,
}: {
  name: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name] ?? paths.box}
    </svg>
  );
}
