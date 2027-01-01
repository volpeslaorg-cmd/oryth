import { useCallback, useEffect, useId, useLayoutEffect, useRef } from 'react';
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

// Keep the app's existing RTL order: the first tab remains on the right.
const PAD = 30;
const HEIGHT = 70;
const DURATION = 200;
const KEYBOARD_THRESHOLD = 120;

export default function Nav({ tab, onChange, placement = 'bottom' }: NavProps) {
  const { t } = useT();
  const activeIndex = Math.max(0, TABS.findIndex((item) => item.id === tab));
  const id = `oryth-nav-${useId().replace(/:/g, '')}`;
  const navRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const shapeRef = useRef<SVGPathElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const iconRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const xRef = useRef<number | null>(null);
  const activeRef = useRef(activeIndex);
  const frameRef = useRef(0);

  const itemWidth = useCallback(() => {
    const width = navRef.current?.clientWidth ?? 0;
    return Math.max(0, (width - PAD * 2) / TABS.length);
  }, []);

  const centerOf = useCallback((index: number) => {
    const width = navRef.current?.clientWidth ?? 0;
    return width - (PAD + itemWidth() * (index + 0.5));
  }, [itemWidth]);

  const draw = useCallback((x: number) => {
    const nav = navRef.current;
    const shape = shapeRef.current;
    const ball = ballRef.current;
    if (!nav || !shape || !ball) return;

    const width = nav.clientWidth;
    if (width <= 0) return;
    svgRef.current?.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
    xRef.current = x;
    const left = Math.max(8, Math.min(22, x - 52));
    const right = Math.max(8, Math.min(22, width - x - 52));

    shape.setAttribute('d', `
      M0 ${left} Q0 0 ${left} 0
      L${x - 52} 0
      C${x - 30} 0 ${x - 36} 42 ${x} 42
      C${x + 36} 42 ${x + 30} 0 ${x + 52} 0
      L${width - right} 0 Q${width} 0 ${width} ${right}
      L${width} ${HEIGHT - 22} Q${width} ${HEIGHT} ${width - 22} ${HEIGHT}
      L22 ${HEIGHT} Q0 ${HEIGHT} 0 ${HEIGHT - 22} Z
    `);

    ball.style.transform = `translate3d(${x - 28}px, 0, 0)`;

    const widthPerItem = itemWidth() || 1;
    iconRefs.current.forEach((icon, index) => {
      if (!icon) return;
      const near = Math.max(0, 1 - Math.abs(x - centerOf(index)) / widthPerItem);
      icon.style.transform = `translate3d(-50%, calc(-50% - ${26 * near}px), 0)`;
      icon.style.color = near > 0.5 ? 'var(--nav-on)' : '';
    });
  }, [centerOf, itemWidth]);

  useLayoutEffect(() => {
    activeRef.current = activeIndex;
    const from = xRef.current;
    const to = centerOf(activeIndex);
    if (to <= 0) return;
    if (from === null) {
      draw(to);
      return;
    }

    cancelAnimationFrame(frameRef.current);
    const startedAt = performance.now();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.dataset.motion === 'reduced';

    const animate = (now: number) => {
      const progress = reduceMotion ? 1 : Math.min(1, Math.max(0, (now - startedAt) / DURATION));
      const c = 1.1;
      const eased = 1 + (c + 1) * Math.pow(progress - 1, 3) + c * Math.pow(progress - 1, 2);
      draw(from + (to - from) * eased);
      if (progress < 1) frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [activeIndex, centerOf, draw]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const viewport = window.visualViewport;
    let baselineHeight = viewport?.height ?? window.innerHeight;

    const updateKeyboardVisibility = () => {
      const focused = document.activeElement;
      const isEditable = focused instanceof HTMLElement
        && (focused.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName));
      const currentHeight = viewport?.height ?? window.innerHeight;
      const keyboardOpen = isEditable && currentHeight < baselineHeight - KEYBOARD_THRESHOLD;
      nav.classList.toggle('keyboard-open', keyboardOpen);

      if (!isEditable && currentHeight > baselineHeight - 80) {
        baselineHeight = currentHeight;
      }
    };

    const resetViewportBaseline = () => {
      const frame = window.requestAnimationFrame(() => {
        baselineHeight = viewport?.height ?? window.innerHeight;
        updateKeyboardVisibility();
      });
      return frame;
    };

    viewport?.addEventListener('resize', updateKeyboardVisibility);
    window.addEventListener('resize', updateKeyboardVisibility);
    document.addEventListener('focusin', updateKeyboardVisibility);
    document.addEventListener('focusout', updateKeyboardVisibility);
    window.addEventListener('orientationchange', resetViewportBaseline);

    updateKeyboardVisibility();
    return () => {
      viewport?.removeEventListener('resize', updateKeyboardVisibility);
      window.removeEventListener('resize', updateKeyboardVisibility);
      document.removeEventListener('focusin', updateKeyboardVisibility);
      document.removeEventListener('focusout', updateKeyboardVisibility);
      window.removeEventListener('orientationchange', resetViewportBaseline);
      nav.classList.remove('keyboard-open');
    };
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let previousWidth = nav.clientWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = nav.clientWidth;
      if (nextWidth === previousWidth) return;
      previousWidth = nextWidth;
      cancelAnimationFrame(frameRef.current);
      draw(centerOf(activeRef.current));
    });
    observer.observe(nav);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
    };
  }, [centerOf, draw]);

  return (
    <nav
      ref={navRef}
      className={`bottom-nav${placement === 'top' ? ' nav-top' : ''}`}
      aria-label={t('nav.aria')}
    >
      <svg ref={svgRef} className="nav-curve-shape" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path id={`${id}-shape`} ref={shapeRef} />
          <clipPath id={`${id}-clip`}><use href={`#${id}-shape`} /></clipPath>
          <linearGradient id={`${id}-surface`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".13" />
            <stop offset=".5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".28" />
          </linearGradient>
        </defs>
        <use href={`#${id}-shape`} className="nav-curve-base" />
        <use href={`#${id}-shape`} fill={`url(#${id}-surface)`} />
        <g clipPath={`url(#${id}-clip)`}>
          <use href={`#${id}-shape`} className="nav-curve-glow" />
          <use href={`#${id}-shape`} className="nav-curve-neon-flow" />
          <use href={`#${id}-shape`} className="nav-curve-edge" />
        </g>
      </svg>
      <div className="hn-ball" ref={ballRef} aria-hidden="true" />
      <div className="nav-items">
        {TABS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item${tab === item.id ? ' active' : ''}${item.id === 'home' ? ' nav-home' : ''}`}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <span
              className="nav-icon-wrap"
              ref={(element) => { iconRefs.current[index] = element; }}
            >
              <Icon name={item.icon} size={22} />
            </span>
            <span className="nav-label">{t(item.labelKey)}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
