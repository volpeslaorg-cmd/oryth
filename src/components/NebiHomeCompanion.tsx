import { useState } from 'react';
import Nebi3D from './Nebi3D';

export default function NebiHomeCompanion({ active }: { active: boolean }) {
  const [play, setPlay] = useState(false);
  return (
    <button
      type="button"
      className={['nebi-home-companion', active ? 'nebi-home-enter' : '', play ? 'playing' : ''].filter(Boolean).join(' ')}
      aria-label="Play with Nebi"
      onClick={() => {
        setPlay(true);
        window.setTimeout(() => setPlay(false), 1250);
      }}
    >
      <Nebi3D />
      <span className="nebi-home-glint" aria-hidden="true">✦</span>
    </button>
  );
}
