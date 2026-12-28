import type { CSSProperties, ReactNode } from 'react';

/* ============================================================
   مجموعهٔ یکپارچهٔ آیکون‌های برداری ORYTH
   همهٔ آیکون‌ها خطی، هم‌وزن و وابسته به رنگ متن هستند.
   ============================================================ */

const PATHS: Record<string, ReactNode> = {
  house: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5M9.5 20v-6h5v6" />,
  home: (
    <>
      <circle cx="12" cy="12" r="6.2" />
      <path d="M6 12c2 1.2 4 1.8 6 1.8s4-.6 6-1.8" />
      <ellipse cx="12" cy="12" rx="10.2" ry="3.6" transform="rotate(-24 12 12)" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M3.5 10h17M8 3.5V7M16 3.5V7" />
      <circle cx="8.5" cy="14" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  heart: <path d="M20.5 8.8c0 5-8.5 10-8.5 10s-8.5-5-8.5-10A4.3 4.3 0 0 1 12 6.2a4.3 4.3 0 0 1 8.5 2.6Z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  edit: (
    <>
      <path d="M4 20h4L18.5 9.5l-4-4L4 16v4Z" />
      <path d="M13 7l4 4" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4h5v3M6.5 7l.9 13h9.2l.9-13" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
    </>
  ),
  check: <path d="M5 13l4.2 4.2L19 7" />,
  send: <path d="M12 19V5M6 11l6-6 6 6" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  upload: <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 2 5.5 2 5.5H4s2-1 2-5.5Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.6" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3.5 12h17" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.8 1.8 0 0 1 1.4-3h1A4.9 4.9 0 0 0 22 9.8C22 6 17.5 3 12 3Z" />
      <circle cx="7.5" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="11" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="9" cy="7" r="2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="8" cy="17" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9 12 3.5Z" />
      <path d="M19 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
    </>
  ),
  brain: (
    <>
      <path d="M12 5.5a3 3 0 0 0-5 1.8 3 3 0 0 0-2 4.3 3 3 0 0 0 2 4.4A3 3 0 0 0 12 18V5.5Z" />
      <path d="M12 5.5a3 3 0 0 1 5 1.8 3 3 0 0 1 2 4.3 3 3 0 0 1-2 4.4A3 3 0 0 1 12 18V5.5Z" />
      <path d="M9.5 9.5h1M14 11.5h-1" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.3" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  chart: <path d="M5 20V10M12 20V4M19 20v-7M3 20h18" />,
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" />
      <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h6" />
    </>
  ),
  rocket: (
    <>
      <path d="M12 3c4 2 6 6 6 11l-3 3H9l-3-3c0-5 2-9 6-11Z" />
      <circle cx="12" cy="10" r="2" />
      <path d="M9 17l-2 4 4-1M15 17l2 4-4-1" />
    </>
  ),
  telescope: (
    <>
      <path d="M4 20h16M7.5 20l4-7" />
      <path d="M9 8.5l8.5-4.5 1.8 3.6-8.5 4.5L9 8.5Z" />
      <path d="M13 13l2.5 7" />
    </>
  ),
  planet: (
    <>
      {/* Only the foreground section of Saturn's ring is visible; the rear arc stays hidden behind the planet. */}
      <circle cx="12" cy="12" r="6.5" />
      <path d="M2.8 14.7C6.7 18.1 15.8 17.7 21.1 9.4" />
    </>
  ),
  leaf: (
    <>
      <path d="M20.5 3.5C11 3.5 5 6.8 5 13a5.5 5.5 0 0 0 5.5 5.5c6.2 0 9.5-6 10-15Z" />
      <path d="M3.5 21c2.5-5 6-8 11-11" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3" />
      <path d="M8 15h8" />
    </>
  ),
  building: (
    <>
      <path d="M4 21h16M6 21V11h5v10M11 21V5h7v16" />
      <path d="M14 8h1M14 12h1M14 16h1M8 14h1M8 17h1" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z" />
    </>
  ),
  bolt: <path d="M13 2.5 4.5 14H10l-1 7.5L18.5 10H13l0-7.5Z" />,
  cube: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.2l3.2 2" />
    </>
  ),
  star: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8L12 3.5Z" />,
  route: (
    <>
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M8.2 18H14a4 4 0 0 0 4-4V8.2" />
    </>
  ),
  diamond: (
    <>
      <path d="M12 3l6 6-6 12L6 9l6-6Z" />
      <path d="M6 9h12" />
    </>
  ),
  tools: (
    <>
      <path d="M14.5 4.5a4 4 0 0 0-4.9 5L4 15.1V20h4.9l5.6-5.6a4 4 0 0 0 5-4.9l-2.8 2.8-2.5-2.5 2.8-2.8Z" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v16M7 20h10M5 8h14" />
      <path d="M5 8l-2.5 5h5L5 8ZM19 8l-2.5 5h5L19 8Z" />
    </>
  ),
  flame: <path d="M12 3c1 3 4 4 4 8a4 4 0 0 1-8 0c0-1.5.7-2.5 1.5-3.5C10.5 6 11 5 12 3Z" />,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  atom: (
    <>
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="12" rx="9" ry="3.4" />
      <ellipse cx="12" cy="12" rx="9" ry="3.4" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="3.4" transform="rotate(-60 12 12)" />
    </>
  ),
  orbit: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-20 12 12)" />
    </>
  ),
  galaxy: (
    <>
      <path d="M12 12c0-2 1.8-3.2 3.4-2.2M12 12c0 2-1.8 3.2-3.4 2.2M12 12c3-1 6 1 6 4M12 12c-3 1-6-1-6-4M12 12c1 3-1 6-4 6M12 12c-1-3 1-6 4-6" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z" />
      <path d="m8.5 12 2.2 2.2 4.8-5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </>
  ),
  pulse: <path d="M3 12h4l2.2-6 4.1 12 2.2-6H21" />,
  tag: (
    <>
      <path d="M4 12l8-8h8v8l-8 8-8-8Z" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  inner: (
    <>
      <path d="M12 20s-7.5-4.3-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.7-7.5 10-7.5 10Z" />
      <path d="M9 12h6M12 9v6" />
    </>
  ),
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  heartPulse: (
    <>
      <path d="M20.5 8.8c0 5-8.5 10-8.5 10s-8.5-5-8.5-10A4.3 4.3 0 0 1 12 6.2a4.3 4.3 0 0 1 8.5 2.6Z" />
      <path d="M8.5 11.5h2l1.2-2.2 1.5 4 1.1-1.8h1.2" />
    </>
  ),

  forest: (
    <>
      <path d="M12 3 6.5 10h3L5 16h5v5h4v-5h5l-4.5-6h3L12 3Z" />
      <path d="M12 15v6" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-9" />
      <path d="M12 13C5 13 4 8 4 5c5 0 8 2 8 8ZM12 10c0-5 3-7 8-7 0 4-1 8-8 9" />
    </>
  ),
  waves: (
    <>
      <path d="M3 9c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 4.3-2 5.5-1" />
      <path d="M3 14c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 4.3-2 5.5-1" />
      <path d="M3 19c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 4.3-2 5.5-1" />
    </>
  ),
  solarPanel: (
    <>
      <path d="m4 7 15-2 2 10-15 2L4 7Z" />
      <path d="m9 6.3 2 10M14 5.7l2 9.7M5 11.5l15-2M7 17l-2 4M17 16l2 4M3 21h18" />
    </>
  ),
  skyline: (
    <>
      <path d="M3 21V10h5v11M8 21V4h7v17M15 21V8h6v13M5 13h1M5 16h1M11 8h1M11 12h1M11 16h1M18 12h1M18 16h1" />
    </>
  ),
  research: (
    <>
      <path d="M4 20h16M6 20V9l6-5 6 5v11M9 20v-6h6v6" />
      <path d="M9 9h.01M15 9h.01M12 7v3" />
    </>
  ),
  outpost: (
    <>
      <path d="M4 20V9l8-5 8 5v11H4Z" />
      <path d="M8 20v-6h8v6M12 4v5M4 9h16" />
    </>
  ),
  rover: (
    <>
      <path d="m4 14 2-5h10l4 5v4H4v-4Z" />
      <circle cx="8" cy="19" r="2" />
      <circle cx="17" cy="19" r="2" />
      <path d="m10 9 2-4 3 4M12 5V3M10 14h.01M15 14h.01" />
    </>
  ),
  satellite: (
    <>
      <rect x="9" y="9" width="6" height="6" rx="1" transform="rotate(-35 12 12)" />
      <path d="m8 8-4-3-2 3 4 3M16 16l4 3 2-3-4-3M11 8l-2-4M13 16l2 4" />
      <path d="M6 4 4 2M18 20l2 2" />
    </>
  ),

};

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
}

export default function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 1.8, className, style }: IconProps) {
  const content = PATHS[name] ?? PATHS.sparkles;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
    >
      {content}
    </svg>
  );
}
