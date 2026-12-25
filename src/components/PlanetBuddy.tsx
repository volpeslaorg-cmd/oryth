import { useMemo, useState } from 'react';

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
        <span className="neb-spark neb-spark-one">✦</span>
        <span className="neb-spark neb-spark-two">·</span>
        <span className="neb-orbit" />
        <svg className="neb-creature" viewBox="0 0 220 210" role="img" aria-label="Nebi, a cute imaginary cosmic creature">
          <defs>
            <linearGradient id="nebiBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#b9f4ed" />
              <stop offset=".48" stopColor="#70cbd0" />
              <stop offset="1" stopColor="#657bd5" />
            </linearGradient>
            <linearGradient id="nebiEar" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#c5a9ff" />
              <stop offset="1" stopColor="#69d8dc" />
            </linearGradient>
            <radialGradient id="nebiCheek">
              <stop offset="0" stopColor="#ff9bb5" stopOpacity=".8" />
              <stop offset="1" stopColor="#ff9bb5" stopOpacity="0" />
            </radialGradient>
            <filter id="nebiGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>
          <ellipse cx="110" cy="185" rx="57" ry="10" fill="#6bdde2" opacity=".18" />
          <path className="neb-tail" d="M157 133 C190 135 191 166 171 169 C158 171 155 157 166 153" fill="none" stroke="#8bdde0" strokeWidth="10" strokeLinecap="round" />
          <path d="M60 81 C30 35 40 22 70 53 C79 62 82 73 83 83Z" fill="url(#nebiEar)" stroke="#b6f5ee" strokeWidth="2" />
          <path d="M143 81 C173 35 163 22 133 53 C124 62 121 73 120 83Z" fill="url(#nebiEar)" stroke="#b6f5ee" strokeWidth="2" />
          <path d="M102 39 C94 18 105 8 112 18 C117 26 109 30 110 39" fill="none" stroke="#8be8df" strokeWidth="5" strokeLinecap="round" />
          <circle cx="112" cy="15" r="7" fill="#ffd47e" />
          <circle cx="112" cy="15" r="13" fill="#ffd47e" opacity=".25" filter="url(#nebiGlow)" />
          <path d="M49 115 C47 72 75 49 111 50 C151 50 176 78 171 121 C167 160 146 179 110 179 C73 179 53 157 49 115Z" fill="url(#nebiBody)" stroke="#c8fff3" strokeWidth="2.5" />
          <path d="M69 94 C78 70 98 62 119 65" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".2" />
          <ellipse cx="79" cy="132" rx="19" ry="12" fill="url(#nebiCheek)" />
          <ellipse cx="143" cy="132" rx="19" ry="12" fill="url(#nebiCheek)" />
          <g className="neb-eyes">
            <ellipse cx="86" cy="116" rx="10" ry="14" fill="#17223e" />
            <ellipse cx="135" cy="116" rx="10" ry="14" fill="#17223e" />
            <ellipse cx="89" cy="111" rx="3.5" ry="4.5" fill="#fff" />
            <ellipse cx="138" cy="111" rx="3.5" ry="4.5" fill="#fff" />
          </g>
          <path className="neb-mouth" d="M104 137 Q110 144 117 137" fill="none" stroke="#33466c" strokeWidth="3" strokeLinecap="round" />
          <path d="M105 77 Q111 68 117 77" fill="none" stroke="#e9fffb" strokeWidth="3" strokeLinecap="round" opacity=".8" />
          <path d="M127 151 Q145 161 153 145" fill="none" stroke="#d7ffff" strokeWidth="3" strokeLinecap="round" opacity=".45" />
          <path d="M69 155 Q57 165 61 174" fill="none" stroke="#a9f3e8" strokeWidth="5" strokeLinecap="round" />
          <path d="M151 155 Q163 165 159 174" fill="none" stroke="#a9f3e8" strokeWidth="5" strokeLinecap="round" />
          <path d="M109 88 l4 -8 4 8 8 4 -8 4 -4 8 -4 -8 -8 -4Z" fill="#fff1b7" opacity=".9" />
        </svg>
        <span className="neb-reaction" key={reaction}>{reactions[reaction]}</span>
      </button>
    </section>
  );
}
