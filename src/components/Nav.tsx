import type { ReactNode } from 'react';

export type Tab = 'home' | 'calendar' | 'activities' | 'inner' | 'more';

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
        <circle cx="12" cy="12" r="6.5" />
        <path d="M6 12c2 1.3 4 1.9 6 1.9s4-.6 6-1.9" />
        <ellipse cx="12" cy="12" rx="10.5" ry="3.8" transform="rotate(-24 12 12)" />
      </svg>
    ),
  },
  {
    id: 'calendar',
    label: 'تقویم',
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M3.5 10h17M8 3.5V7M16 3.5V7" />
        <circle cx="8.5" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'activities',
    label: 'فعالیت‌ها',
    icon: (
      <svg {...iconProps}>
        <path d="M12 5v14M5 12h14" />
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      </svg>
    ),
  },
  {
    id: 'inner',
    label: 'جهان درون',
    icon: (
      <svg {...iconProps}>
        <path d="M12 20s-7.5-4.3-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.7-7.5 10-7.5 10Z" />
        <path d="M9 12h6M12 9v6" />
      </svg>
    ),
  },
  {
    id: 'more',
    label: 'بیشتر',
    icon: (
      <svg {...iconProps}>
        <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

export default function Nav({ tab, onChange }: NavProps) {
  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی">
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
