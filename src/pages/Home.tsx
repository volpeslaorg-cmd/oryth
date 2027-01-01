import { useLayoutEffect, useMemo, useRef } from 'react';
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
  const homeRootRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!active || !homeRootRef.current) return;
    // Force layout calculation before reporting the home screen as ready.
    homeRootRef.current.getBoundingClientRect();
    window.dispatchEvent(new Event('oryth:home-layout-ready'));
  }, [active]);
  const { t, lang } = useT();
  const today = todayKey();
  const planet = app.data.planet;
  const level = useMemo(() => levelInfo(planet.totalXp), [planet.totalXp]);
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const todaySummary = useMemo(() => summarizeDay(app.data.activities, today), [app.data.activities, today]);
  const missions = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const activeMissions = missions.filter((m) => !m.claimed).slice(0, 1);
  const streak = useMemo(() => activeStreak(app.data.activities, today), [app.data.activities, today]);
  const recent = useMemo(() => recentActivities(app.data.activities, 4), [app.data.activities]);
  const hasAnyActivity = app.data.activities.length > 0;

  return (
    <div ref={homeRootRef} className="page">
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
            <Icon name="sliders" size={22} />
          </button>
          <span className="stage-pill">{t('c.level', { n: num(level.level, lang) })}</span>
        </div>
      </header>

      <section className="planet-hero" aria-label={t('home.planet')}>
        <Planet
          evolution={evolution}
          variant="home"
          dev={planet.dev}
          active={active}
          quality={app.data.prefs.quality}
          motion={app.data.prefs.motion}
          builds={planet.builds}
          seed={planet.seed}
        />
      </section>

      <section className="card" aria-label={t('home.statusAria')}>
        <p className="strong small" style={{ marginBottom: 9 }}>{t('home.planetStatus')}</p>
        <div className="level-card">
          <div className="level-line">
            <span className="level-big">{t('c.level', { n: num(level.level, lang) })}</span>
            <span className="muted">
              {num(level.into, lang)} / {num(level.need, lang)} XP
            </span>
          </div>
          <div className="bar">
            <span style={{ width: `${Math.round(level.pct * 100)}%` }} />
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
          <p className="tiny muted">{t('home.todaySummary')}</p>
          <p className="strong" style={{ fontSize: 13.5 }}>
            {t('home.todayCount', { n: num(todaySummary.completed.length, lang) })}
            {streak > 1 ? ` ${t('home.streak', { n: num(streak, lang) })}` : ''}
          </p>
          <p className="tiny muted">
            {fmtMinutes(todaySummary.minutes, lang)} · {num(todaySummary.xp, lang)} XP
            {todaySummary.pending.length > 0 ? ` ${t('home.pending', { n: num(todaySummary.pending.length, lang) })}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm home-activity-action" onClick={onAddActivity}>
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
        <button type="button" className="btn btn-primary grow home-build-action" onClick={() => go('develop')}>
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
          <button type="button" className="btn btn-primary btn-sm home-activity-action" onClick={onAddActivity}>
            <Icon name="plus" size={15} />
            {t('home.firstActivity')}
          </button>
        </section>
      )}

    </div>
  );
}
