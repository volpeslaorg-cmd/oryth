import type { ReactNode } from 'react';

export type Tab = 'home' | 'day' | 'record' | 'reports' | 'world';

interface NavProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
}

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'home',
    label: 'خانه',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="7" />
        <path d="M5 12c2.2 1.4 4.5 2 7 2s4.8-.6 7-2" />
        <ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-24 12 12)" />
      </svg>
    ),
  },
  {
    id: 'day',
    label: 'روز من',
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M3.5 10h17M8 3.5V7M16 3.5V7" />
        <circle cx="8.5" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="15.5" cy="14" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'record',
    label: 'ثبت',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    ),
  },
  {
    id: 'reports',
    label: 'گزارش',
    icon: (
      <svg {...iconProps}>
        <path d="M4 19.5h16" />
        <path d="M7 16V11M12 16V6.5M17 16v-8" />
        <path d="M5 8.5l4-3 4 2 6-4.5" />
      </svg>
    ),
  },
  {
    id: 'world',
    label: 'جهان',
    icon: (
      <svg {...iconProps}>
        <path d="M12 3l2.4 5.4L20 9.2l-4.2 4 1.1 5.8L12 16.2 7.1 19l1.1-5.8L4 9.2l5.6-.8z" />
      </svg>
    ),
  },
];

export default function Nav({ tab, onChange }: NavProps) {
  return (
    <nav className="bottom-nav" aria-label="بخش‌های اپ">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={tab === t.id ? 'nav-item active' : 'nav-item'}
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
