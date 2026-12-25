import type { CSSProperties } from 'react';
import type { ReactNode } from 'react';

interface Props {
  categoryId: string;
  color?: string;
  size?: number;
}

export default function CategoryIcon({ categoryId, color = 'currentColor', size = 18 }: Props) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    style: { flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' } as CSSProperties,
  };
  const paths: Record<string, ReactNode> = {
    learn: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h6"/></>,
    kindness: <><path d="M20.5 8.8c0 5-8.5 10-8.5 10s-8.5-5-8.5-10A4.3 4.3 0 0 1 12 6.2a4.3 4.3 0 0 1 8.5 2.6Z"/><path d="M8.5 11.5h2l1.2-2.2 1.5 4 1.1-1.8h1.2"/></>,
    health: <><path d="M3 12h4l2.2-6 4.1 12 2.2-6H21"/></>,
    art: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.8 1.8 0 0 1 1.4-3h1A4.9 4.9 0 0 0 22 9.8C22 6 17.5 3 12 3Z"/><circle cx="7.5" cy="10" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/></>,
    environment: <><path d="M20.5 3.5C11 3.5 5 6.8 5 13a5.5 5.5 0 0 0 5.5 5.5c6.2 0 9.5-6 10-15Z"/><path d="M3.5 21c2.5-5 6-8 11-11"/></>,
    responsibility: <><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
  };
  return <svg {...common}>{paths[categoryId] ?? <><path d="m12 3 1.6 6.4L20 12l-6.4 2.6L12 21l-1.6-6.4L4 12l6.4-2.6L12 3Z"/></>}</svg>;
}
