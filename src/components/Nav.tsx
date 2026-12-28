import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import Icon from './Icon';

export type Tab = 'home' | 'calendar' | 'activities' | 'inner' | 'more';

interface NavProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
  placement?: 'top' | 'bottom';
}

const TABS: { id: Tab; labelKey: TKey; icon: string }[] = [
  { id: 'activities', labelKey: 'nav.activities', icon: 'plus' },
  { id: 'calendar', labelKey: 'nav.calendar', icon: 'calendar' },
  { id: 'home', labelKey: 'nav.home', icon: 'planet' },
  { id: 'inner', labelKey: 'nav.inner', icon: 'inner' },
  { id: 'more', labelKey: 'nav.more', icon: 'more' },
];

export default function Nav({ tab, onChange, placement = 'bottom' }: NavProps) {
  const { t } = useT();
  return (
    <nav className={`bottom-nav${placement === "top" ? " nav-top" : ""}`} aria-label={t('nav.aria')}>
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`nav-item${tab === item.id ? ' active' : ''}${item.id === 'home' ? ' nav-home' : ''}`}
          aria-current={tab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <span className="nav-icon-shell" aria-hidden="true">
            <Icon name={item.icon} size={23} className="nav-icon-glyph" />
          </span>
          <span>{t(item.labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
