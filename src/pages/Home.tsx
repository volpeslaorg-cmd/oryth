import { useMemo, useState } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import ActivityForm from '../components/ActivityForm';
import { RESOURCES, dailyMissions, evolutionOf, levelInfo, stageOf, summarizeDay, stageProgressText } from '../lib/game';
import { activeStreak } from '../lib/game';
import { faNum, formatMinutes, todayKey } from '../lib/date';
import { companionMessage, isCloudConfigured } from '../lib/ai';
import type { Page } from '../routes';

interface HomeProps {
  go: (page: Page) => void;
}

export default function Home({ go }: HomeProps) {
  const app = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const today = todayKey();
  const planet = app.data.planet;
  const level = useMemo(() => levelInfo(planet.totalXp), [planet.totalXp]);
  const stageStatus = useMemo(() => stageOf(planet), [planet]);
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const todaySummary = useMemo(() => summarizeDay(app.data.activities, today), [app.data.activities, today]);
  const missions = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const activeMissions = missions.filter((m) => !m.claimed).slice(0, 2);
  const message = useMemo(() => companionMessage(app.data, today), [app.data, today]);
  const streak = useMemo(() => activeStreak(app.data.activities, today), [app.data.activities, today]);
  const hasAnyActivity = app.data.activities.length > 0;
  const cloud = isCloudConfigured(app.data);

  return (
    <div className="page">
      <header className="home-top">
        <div className="brand">
          <span className="brand-orb" aria-hidden="true" />
          <div>
            <h1 className="brand-name ltr">ORYTH</h1>
            <p className="brand-sub">جهان شخصی تو</p>
          </div>
        </div>
        <span className="stage-pill">
          <span>سطح {faNum(level.level)}</span>
          <span aria-hidden="true">·</span>
          <span>{stageStatus.stage.name}</span>
        </span>
      </header>

      <section className="planet-hero" aria-label="سیارهٔ من">
        <Planet evolution={evolution} variant="home" />
        <div className="planet-hero-caption">
          <span className="planet-name">سیارهٔ تو</span>
          <span className="planet-hint">برای چرخاندن سیاره بکش</span>
        </div>
      </section>

      <section className="card" aria-label="وضعیت سیاره">
        <div className="level-card">
          <div className="level-line">
            <span className="level-big">سطح {faNum(level.level)}</span>
            <span className="muted">
              {faNum(level.into)} / {faNum(level.need)} XP
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${Math.round(level.pct * 100)}%` }} />
          </div>
          <div className="level-line">
            <span className="muted small">مرحلهٔ {faNum(stageStatus.stage.index)}: {stageStatus.stage.name}</span>
            <span className="dim tiny">{faNum(Math.round(stageStatus.progress * 100))}٪</span>
          </div>
          <div className="bar good">
            <span style={{ width: `${Math.round(stageStatus.progress * 100)}%` }} />
          </div>
          <p className="tiny muted">{stageProgressText(stageStatus)}</p>
        </div>

        <div className="resource-grid" style={{ marginTop: 12 }} aria-label="منابع">
          {RESOURCES.map((r) => (
            <div key={r.id} className="resource-cell" title={r.hint}>
              <span className="res-icon" style={{ color: r.color }}>{r.icon}</span>
              <span className="res-value" style={{ color: r.color }}>{faNum(planet.resources[r.id])}</span>
              <span className="res-name">{r.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card card-tight today-strip" aria-label="خلاصهٔ امروز">
        <div
          className="ring"
          style={{ ['--pct' as string]: `${Math.min(100, todaySummary.completed.length * 20)}%` }}
        >
          <span>{faNum(todaySummary.completed.length)}</span>
        </div>
        <div className="grow">
          <p className="strong" style={{ fontSize: 13.5 }}>
            امروز {faNum(todaySummary.completed.length)} فعالیت
            {streak > 1 ? ` · ${faNum(streak)} روز پیوسته` : ''}
          </p>
          <p className="tiny muted">
            {formatMinutes(todaySummary.minutes)} · {faNum(todaySummary.xp)} XP
            {todaySummary.pending.length > 0 ? ` · ${faNum(todaySummary.pending.length)} ناتمام` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setFormOpen(true)}>
          + ثبت
        </button>
      </section>

      {activeMissions.length > 0 && (
        <section aria-label="مأموریت‌های امروز" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div className="section-head">
            <h2 className="section-title">🎯 مأموریت‌های امروز</h2>
            <button type="button" className="link-btn" onClick={() => go('missions')}>
              همه
            </button>
          </div>
          {activeMissions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return (
              <button
                key={m.key}
                type="button"
                className={m.done ? 'mini-mission done' : 'mini-mission'}
                style={{ textAlign: 'right', color: 'inherit' }}
                onClick={() => go('missions')}
              >
                <span className="row between">
                  <span className="strong" style={{ fontSize: 13 }}>
                    <span style={{ marginInlineEnd: 6 }}>{m.icon}</span>
                    {m.title}
                  </span>
                  <span className="tiny muted">
                    {faNum(m.progress)} / {faNum(m.target)}
                  </span>
                </span>
                <span className="bar">
                  <span style={{ width: `${pct}%` }} />
                </span>
              </button>
            );
          })}
        </section>
      )}

      <section className="card ai-card" aria-label="همراه هوشمند">
        <div className="ai-head">
          <span className="ai-avatar" aria-hidden="true">✦</span>
          <div className="grow">
            <p className="strong" style={{ fontSize: 14 }}>همراه هوشمند</p>
            <p className="tiny muted">{cloud ? 'سرویس متصل است' : 'حالت محلی · بدون اینترنت'}</p>
          </div>
        </div>
        <p className="small" style={{ lineHeight: 1.85 }}>{message}</p>
        <div className="row">
          <button type="button" className="btn btn-sm btn-primary grow" onClick={() => go('ai')}>
            گفتگو
          </button>
          <button type="button" className="btn btn-sm grow" onClick={() => go('activities')}>
            ثبت با همراه
          </button>
        </div>
      </section>

      <div className="row">
        <button type="button" className="btn grow" onClick={() => go('develop')}>
          🏗️ توسعهٔ سیاره
        </button>
        <button type="button" className="btn grow" onClick={() => go('explorer')}>
          🪐 کاوش سیاره
        </button>
      </div>

      {!hasAnyActivity && (
        <section className="card">
          <h2 className="section-title">به ORYTH خوش آمدی</h2>
          <p className="small muted" style={{ marginTop: 6, lineHeight: 1.9 }}>
            کارهای واقعی‌ات را ثبت کن تا سیاره‌ات گرم شود، جان بگیرد و تمدن شکل بگیرد. می‌توانی از صفر شروع کنی یا یک نمونهٔ دو هفته‌ای ببینی.
          </p>
          <div className="row wrap" style={{ marginTop: 11 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                app.loadSample();
                app.notify('داده نمونه بارگذاری شد');
              }}
            >
              نمایش نمونه
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setFormOpen(true)}>
              ثبت اولین فعالیت
            </button>
          </div>
        </section>
      )}

      <ActivityForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
