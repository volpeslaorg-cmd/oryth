import { useEffect, useRef, useState } from 'react';
import Nebi3D from './Nebi3D';
import type { Page } from '../routes';

interface Props { page: Page; }

export default function NebiEncounter({ page }: Props) {
  const [visible, setVisible] = useState(false);
  const pageRef = useRef(page);
  pageRef.current = page;

  useEffect(() => {
    let timer = 0;
    let hideTimer = 0;
    let alive = true;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (document.visibilityState === 'visible' && pageRef.current !== 'home' && !['settings', 'ai'].includes(pageRef.current)) {
          setVisible(true);
          window.clearTimeout(hideTimer);
          hideTimer = window.setTimeout(() => setVisible(false), 5600);
        }
        schedule();
      }, 46000 + Math.random() * 44000);
    };
    schedule();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible || page === 'home') return null;
  return (
    <div className="nebi-encounter" aria-hidden="true">
      <Nebi3D />
      <span className="nebi-encounter-glint">✦</span>
    </div>
  );
}
