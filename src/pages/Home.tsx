import { useMemo } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import { faNum } from '../lib/date';
import { MAX_STAGE_XP, levelInfo, stageOf } from '../lib/planet';
import type { Tab } from '../components/Nav';

interface HomeProps {
  onNavigate: (tab: Tab) => void;
  onExplore: () => void;
}

export default function Home({ onNavigate, onExplore }: HomeProps) {
  const app = useApp();
  const totalXp = app.data.planet.totalXp;
  const level = useMemo(() => levelInfo(totalXp), [totalXp]);
  const { stage, progress: stageProgress } = useMemo(() => stageOf(totalXp), [totalXp]);
  const evolution = Math.min(1, totalXp / MAX_STAGE_XP);
  const isEmpty = app.activities.length === 0;

  return (
    <div className="home">
      <header className="home-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <h1 className="brand-name" dir="ltr">
              ORYTH
            </h1>
            <p className="brand-tagline">جهان شخصی تو</p>
          </div>
        </div>
      </header>

      <section className="home-planet" aria-label="سیارهٔ من">
        <Planet evolution={evolution} variant="home" />
        <div className="planet-label">
          <span className="planet-label-title">سیارهٔ من</span>
          <span className="planet-stage-chip">
            مرحلهٔ {faNum(stage.index)} · {stage.name}
          </span>
        </div>

        <div className="stats-row" aria-label="وضعیت سیاره">
          <div className="stat-pill">
            <span className="stat-pill-label">سطح</span>
            <span className="stat-pill-value">{faNum(level.level)}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">XP</span>
            <span className="stat-pill-value">{faNum(totalXp)}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">کریستال</span>
            <span className="stat-pill-value">{faNum(app.data.planet.crystals)}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">غبار ستاره</span>
            <span className="stat-pill-value">{faNum(app.data.planet.stardust)}</span>
          </div>
        </div>

        <div className="level-progress">
          <div className="level-progress-head">
            <span>
              تا سطح {faNum(level.level + 1)}: {faNum(Math.max(0, level.need - level.into))} XP
            </span>
            <span className="muted">{faNum(Math.round(stageProgress * 100))}٪ تا مرحلهٔ بعد</span>
          </div>
          <div className="bar">
            <span className="bar-fill bar-fill-cosmic" style={{ width: `${Math.round(level.pct * 100)}%` }} />
          </div>
        </div>
      </section>

      <button type="button" className="btn-explore" onClick={onExplore}>
        <span className="btn-explore-icon" aria-hidden="true">
          🪐
        </span>
        کاوش سیاره
      </button>

      <div className="home-actions">
        <button type="button" className="btn-home btn-home-secondary" onClick={() => onNavigate('day')}>
          روز من
        </button>
        <button type="button" className="btn-home btn-home-primary" onClick={() => onNavigate('record')}>
          ثبت فعالیت
        </button>
      </div>

      {isEmpty && (
        <section className="card welcome-card">
          <h2>به جهان ORYTH خوش آمدی</h2>
          <p>
            کارهای واقعی‌ات را ثبت کن تا سیاره‌ات کم‌کم گرم شود، جان بگیرد و تکامل پیدا کند. می‌توانی با
            یک داده نمونه دو هفته‌ای شروع کنی یا از صفر بسازی.
          </p>
          <div className="row wrap">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                app.loadSample();
                app.notify('داده نمونه بارگذاری شد');
              }}
            >
              بارگذاری داده نمونه
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('record')}>
              شروع از صفر
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
