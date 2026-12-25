import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import Icon from './Icon';

export type Tab = 'home' | 'calendar' | 'activities' | 'inner' | 'more';

interface NavProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
}

const TABS: { id: Tab; labelKey: TKey; icon: string }[] = [
  { id: 'home', labelKey: 'nav.home', icon: 'home' },
  { id: 'calendar', labelKey: 'nav.calendar', icon: 'calendar' },
  { id: 'activities', labelKey: 'nav.activities', icon: 'plus' },
  { id: 'inner', labelKey: 'nav.inner', icon: 'inner' },
  { id: 'more', labelKey: 'nav.more', icon: 'more' },
];

export default function Nav({ tab, onChange }: NavProps) {
  const { t } = useT();
  return (
    <nav className="bottom-nav" aria-label={t('nav.aria')}>
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={tab === item.id ? 'nav-item active' : 'nav-item'}
          aria-current={tab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.icon} size={22} />
          <span>{t(item.labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
