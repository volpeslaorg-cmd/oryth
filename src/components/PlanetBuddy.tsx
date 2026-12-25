import { useMemo, useState } from 'react';
import Nebi3D from './Nebi3D';

interface PlanetBuddyProps {
  language: 'fa' | 'en';
  todayCount: number;
  energy: number;
  natureLevel: number;
}

export default function PlanetBuddy({ language, todayCount, energy, natureLevel }: PlanetBuddyProps) {
  const fa = language === 'fa';
  const mood = useMemo(() => {
    if (todayCount >= 3 || energy >= 80) return 'excited';
    if (todayCount === 0 && energy < 24) return 'sleepy';
    if (natureLevel >= 3) return 'curious';
    return 'happy';
  }, [todayCount, energy, natureLevel]);
  const [reaction, setReaction] = useState(0);

  const reactions = fa
    ? ['هی! من نِبی‌ام! ✨', 'یه ستاره پیدا کردم! ⭐', 'سیاره‌ات قشنگ‌تر شده!', 'بیا یه کم با هم بگردیم!', 'قول می‌دم مراقب اینجا باشم!']
    : ['Hey! I’m Nebi! ✨', 'I found a tiny star! ⭐', 'Your planet looks brighter!', 'Let’s explore a little!', 'I’ll look after this place!'];
  const moodText = fa
    ? ({ excited: 'از انرژی امروزت ذوق‌زده‌ام!', sleepy: 'یکم آرومم… ولی کنارت هستم.', curious: 'دارم گوشه‌وکنار سیاره رو می‌گردم!', happy: 'اینجا کنار تو خوش می‌گذره!' } as const)[mood]
    : ({ excited: 'Your progress makes me sparkle!', sleepy: 'A little sleepy… still here with you.', curious: 'I’m exploring every little corner!', happy: 'I love hanging out here with you!' } as const)[mood];

  return (
    <section className={`neb-buddy-card neb-buddy-${mood}`} aria-label={fa ? 'همراه کوچک سیاره' : 'Your little planet companion'}>
      <div className="neb-buddy-copy">
        <div className="neb-buddy-eyebrow"><span className="neb-live-dot" />{fa ? 'همراه سیاره' : 'PLANET COMPANION'}</div>
        <div className="neb-buddy-name">Nebi <span>✦</span></div>
        <p className="neb-buddy-mood">{moodText}</p>
        <button type="button" className="neb-buddy-talk" onClick={() => setReaction((value) => (value + 1) % reactions.length)}>
          {fa ? 'با نِبی بازی کن' : 'Play with Nebi'} <span aria-hidden="true">↗</span>
        </button>
      </div>
      <button
        type="button"
        className="neb-creature-button"
        onClick={() => setReaction((value) => (value + 1) % reactions.length)}
        aria-label={fa ? 'تعامل با نِبی' : 'Interact with Nebi'}
      >
        <Nebi3D />
        <span className="neb-reaction" key={reaction}>{reactions[reaction]}</span>
      </button>
    </section>
  );
}
