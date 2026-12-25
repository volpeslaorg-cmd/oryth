import { useEffect, useRef, useState } from 'react';
import Nebi3D from './Nebi3D';

export default function NebiHomeCompanion({ active, onTalk }: { active: boolean; onTalk: () => void }) {
  const [play, setPlay] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  return (
    <button
      type="button"
      className={['nebi-home-companion', active ? 'nebi-home-enter' : '', play ? 'playing' : ''].filter(Boolean).join(' ')}
      aria-label="Talk with Nebi"
      title="Talk with Nebi"
      onClick={() => {
        setPlay(true);
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => onTalk(), 420);
      }}
    >
      <Nebi3D />
      <span className="nebi-home-glint" aria-hidden="true">✦</span>
    </button>
  );
}
