import { useMemo } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';
import { ResourceCell, MissionIcon } from '../components/Common';
import { RESOURCES, activeStreak, catName, categoryOf, dailyMissions, evolutionOf, levelInfo, recentActivities, summarizeDay } from '../lib/game';
import { fmtMinutes, num, relativeDay, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import type { Page } from '../routes';

interface HomeProps {
  go: (page: Page) => void;
  onAddActivity: () => void;
  active: boolean;
}

export default function Home({ go, onAddActivity, active }: HomeProps) {
  const app = useApp();
  const { t, lang } = useT();
  const today = todayKey();
  const planet = app.data.planet;
  const level = useMemo(() => levelInfo(planet.totalXp), [planet.totalXp]);
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const todaySummary = useMemo(() => summarizeDay(app.data.activities, today), [app.data.activities, today]);
  const missions = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const activeMissions = missions.filter((m) => !m.claimed).slice(0, 2);
  const streak = useMemo(() => activeStreak(app.data.activities, today), [app.data.activities, today]);
  const recent = useMemo(() => recentActivities(app.data.activities, 4), [app.data.activities]);
  const hasAnyActivity = app.data.activities.length > 0;

  return (
    <div className="page">
      <header className="home-top">
        <div className="brand">
          <div>
            <h1 className="brand-name ltr">Oryth</h1>
          </div>
        </div>
        <div className="home-actions">
          <button type="button" className="home-icon-action ai-action" aria-label={t('ai.title')} onClick={() => go('ai')}>
            <Icon name="sparkles" size={21} />
          </button>
          <button type="button" className="home-icon-action settings-action" aria-label={t('set.title')} onClick={() => go('settings')}>
            <Icon name="settings" size={22} />
          </button>
          <span className="stage-pill">{t('c.level', { n: num(level.level, lang) })}</span>
        </div>
      </header>

      <section className="planet-hero" aria-label={t('home.planet')}>
        <Planet
          evolution={evolution}
          variant="home"
          active={active}
          quality={app.data.prefs.quality}
          motion={app.data.prefs.motion}
          builds={planet.builds}
          seed={planet.seed}
        />
      </section>

      <section className="card" aria-label={t('home.statusAria')}>
        <div className="level-card level-card-orbit">
          <div className="level-gauge" role="img" aria-label={t('c.level', { n: num(level.level, lang) })}>
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <defs>
                <linearGradient id="levelGaugeGlass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="var(--accent-2)" />
                  <stop offset="52%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--exploration)" />
                </linearGradient>
                <radialGradient id="levelGaugeCore">
                  <stop offset="0%" stopColor="rgba(255,255,255,.13)" />
                  <stop offset="72%" stopColor="rgba(22,28,58,.92)" />
                  <stop offset="100%" stopColor="rgba(8,13,30,.98)" />
                </radialGradient>
              </defs>
              <circle cx="80" cy="80" r="67" fill="rgba(100,145,255,.045)" stroke="rgba(190,210,255,.12)" strokeWidth="1.5" />
              {Array.from({ length: 32 }, (_, index) => {
                const filled = index < Math.round(Math.max(0, Math.min(1, level.pct)) * 32);
                return <rect key={index} x="76.5" y="7.5" width="7" height="19" rx="3.5"
                  transform={'rotate(' + index * 11.25 + ' 80 80)'}
                  fill={filled ? 'url(#levelGaugeGlass)' : 'rgba(125,139,190,.16)'}
                  stroke={filled ? 'rgba(224,233,255,.48)' : 'rgba(180,195,235,.06)'}
                  strokeWidth="1"
                  style={filled ? { filter: 'drop-shadow(0 0 3px var(--accent))' } : undefined} />;
              })}
              <circle cx="80" cy="80" r="51" fill="url(#levelGaugeCore)" stroke="rgba(190,210,255,.2)" strokeWidth="1.2" />
              <circle cx="80" cy="80" r="46" fill="none" stroke="rgba(255,255,255,.055)" strokeWidth="1" />
            </svg>
            <span className="level-gauge-value">{num(level.level, lang)}</span>
            <span className="level-gauge-caption">{lang === 'fa' ? 'سطح' : 'LEVEL'}</span>
          </div>
          <div className="level-gauge-info">
            <span className="level-big">{t('c.level', { n: num(level.level, lang) })}</span>
            <span className="muted tiny">{num(level.into, lang)} / {num(level.need, lang)} XP</span>
            <span className="level-gauge-track"><span style={{ width: (Math.round(level.pct * 100)) + '%' }} /></span>
            <span className="tiny dim">{num(Math.round(level.pct * 100), lang)}%</span>
          </div>
        </div>

        <div className="resource-grid" style={{ marginTop: 12 }} aria-label={t('home.resourcesAria')}>
          {RESOURCES.map((r) => (
            <ResourceCell key={r.id} id={r.id} value={planet.resources[r.id]} />
          ))}
        </div>
      </section>

      <section className="card card-tight today-strip" aria-label={t('home.todayAria')}>
        <div
          className="ring"
          style={{ ['--pct' as string]: `${Math.min(100, todaySummary.completed.length * 20)}%` }}
        >
          <span>{num(todaySummary.completed.length, lang)}</span>
        </div>
        <div className="grow">
          <p className="strong" style={{ fontSize: 13.5 }}>
            {t('home.todayCount', { n: num(todaySummary.completed.length, lang) })}
            {streak > 1 ? ` ${t('home.streak', { n: num(streak, lang) })}` : ''}
          </p>
          <p className="tiny muted">
            {fmtMinutes(todaySummary.minutes, lang)} · {num(todaySummary.xp, lang)} XP
            {todaySummary.pending.length > 0 ? ` ${t('home.pending', { n: num(todaySummary.pending.length, lang) })}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onAddActivity}>
          {t('home.add')}
        </button>
      </section>

      <div className="quick-grid">
        <button type="button" className="quick-tile" onClick={() => go('calendar')}>
          <Icon name="calendar" size={19} />
          <span>{t('home.quickCalendar')}</span>
        </button>
        <button type="button" className="quick-tile" onClick={() => go('missions')}>
          <Icon name="target" size={19} />
          <span>{t('home.quickMissions')}</span>
        </button>
        <button type="button" className="quick-tile" onClick={() => go('reports')}>
          <Icon name="chart" size={19} />
          <span>{t('home.quickReports')}</span>
        </button>
        <button type="button" className="quick-tile" onClick={() => go('astronomy')}>
          <Icon name="telescope" size={19} />
          <span>{t('home.quickAstronomy')}</span>
        </button>
      </div>

      {activeMissions.length > 0 && (
        <section aria-label={t('home.missionsAria')} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div className="section-head">
            <h2 className="section-title">{t('home.missionsTitle')}</h2>
            <button type="button" className="link-btn" onClick={() => go('missions')}>
              {t('home.seeAll')}
            </button>
          </div>
          {activeMissions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return (
              <button
                key={m.key}
                type="button"
                className={m.done ? 'mini-mission done' : 'mini-mission'}
                style={{ textAlign: 'start', color: 'inherit' }}
                onClick={() => go('missions')}
              >
                <span className="row between">
                  <span className="strong row" style={{ fontSize: 13, gap: 6 }}>
                    <MissionIcon name={m.icon} category={m.category} size={16} />
                    {m.title}
                  </span>
                  <span className="tiny muted">
                    {num(m.progress, lang)} / {num(m.target, lang)}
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

      <div className="row">
        <button type="button" className="btn grow" onClick={() => go('develop')}>
          <Icon name="building" size={16} />
          {lang === 'fa' ? 'ساخت‌وسازها' : 'My Builds'}
        </button>
      </div>

      {hasAnyActivity && (
        <section className="card card-tight" aria-label={t('home.recent')}>
          <div className="section-head">
            <h2 className="section-title">{t('home.recent')}</h2>
            <button type="button" className="link-btn" onClick={() => go('activities')}>
              {t('home.seeAll')}
            </button>
          </div>
          <div className="act-list" style={{ marginTop: 8 }}>
            {recent.map((a) => {
              const cat = categoryOf(app.data, a.category);
              return (
                <article key={a.id} className="act-card compact">
                  <span className="act-icon" style={{ color: cat.color }}>
                    <CategoryIcon categoryId={cat.id} color={cat.color} size={18} />
                  </span>
                  <div className="act-main">
                    <p className="act-title">{a.title}</p>
                    <div className="act-meta">
                      <span>{catName(cat, lang)}</span>
                      <span>{relativeDay(a.date, lang)}</span>
                      {a.completed && <span>{num(a.xp, lang)} XP</span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {!hasAnyActivity && (
        <section className="card first-activity-card">
          <button type="button" className="btn btn-primary btn-sm" onClick={onAddActivity}>
            <Icon name="plus" size={15} />
            {t('home.firstActivity')}
          </button>
        </section>
      )}

    </div>
  );
}
