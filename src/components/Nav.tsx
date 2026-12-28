import { useEffect, useRef } from 'react';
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

// The app uses RTL tab order: the first item is on the right.
const centerForIndex = (index: number) => 450 - index * 100;

function curvePath(center: number) {
  const left = Math.max(20, center - 34);
  const right = Math.min(480, center + 34);
  const leftControlA = Math.max(20, center - 18);
  const leftControlB = Math.max(20, center - 25);
  const rightControlA = Math.min(480, center + 25);
  const rightControlB = Math.min(480, center + 18);

  return [
    'M20 20',
    `H${left}`,
    `C${leftControlA} 20 ${leftControlB} 70 ${center} 70`,
    `C${rightControlA} 70 ${rightControlB} 20 ${right} 20`,
    'H480 V68 Q480 87 461 87 H39 Q20 87 20 68 Z',
  ].join(' ');
}

export default function Nav({ tab, onChange, placement = 'bottom' }: NavProps) {
  const { t } = useT();
  const activeIndex = Math.max(0, TABS.findIndex((item) => item.id === tab));
  const surfaceRef = useRef<SVGPathElement>(null);
  const bubbleRef = useRef<SVGCircleElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  const positionRef = useRef(centerForIndex(activeIndex));
  const previousIndexRef = useRef(activeIndex);

  useEffect(() => {
    const target = centerForIndex(activeIndex);
    const start = positionRef.current;
    const changed = previousIndexRef.current !== activeIndex;
    previousIndexRef.current = activeIndex;

    const draw = (x: number) => {
      surfaceRef.current?.setAttribute('d', curvePath(x));
      bubbleRef.current?.setAttribute('cx', String(x));
      arcRef.current?.setAttribute('d', `M${x - 19} 49 A22 22 0 0 0 ${x + 19} 49`);
      positionRef.current = x;
    };

    if (!changed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(target);
      return;
    }

    let frame = 0;
    const startedAt = performance.now();
    const duration = 440;

    const animate = (now: number) => {
      const t = Math.min((now - startedAt) / duration, 1);
      // A restrained ease-out spring gives the curve and circle one continuous travel.
      const eased = 1 + 1.15 * Math.pow(t - 1, 3) + 1.15 * Math.pow(t - 1, 2);
      draw(start + (target - start) * eased);
      if (t < 1) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [activeIndex]);

  return (
    <nav className={`bottom-nav${placement === 'top' ? ' nav-top' : ''}`} aria-label={t('nav.aria')}>
      <svg className="nav-curve-shape" viewBox="0 0 500 88" preserveAspectRatio="none" aria-hidden="true">
        <path ref={surfaceRef} className="nav-curve-surface" d={curvePath(centerForIndex(activeIndex))} />
        <circle ref={bubbleRef} className="nav-curve-bubble" cx={centerForIndex(activeIndex)} cy="38" r="26" />
        <path
          ref={arcRef}
          className="nav-curve-active-arc"
          d={`M${centerForIndex(activeIndex) - 19} 49 A22 22 0 0 0 ${centerForIndex(activeIndex) + 19} 49`}
        />
      </svg>
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`nav-item${tab === item.id ? ' active' : ''}${item.id === 'home' ? ' nav-home' : ''}`}
          aria-current={tab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <span className="nav-icon-wrap"><Icon name={item.icon} size={22} /></span>
          <span>{t(item.labelKey)}</span>
        </button>
      ))}
    </nav>
  );
}
