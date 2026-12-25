import { useState } from 'react';
import Nebi3D from './Nebi3D';

export default function NebiHomeCompanion() {
  const [play, setPlay] = useState(false);
  return (
    <button
      type="button"
      className={play ? 'nebi-home-companion playing' : 'nebi-home-companion'}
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
