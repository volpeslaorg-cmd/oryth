import { useMemo, useState } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import ActivityForm from '../components/ActivityForm';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';
import { ResourceCell, MissionIcon } from '../components/Common';
import { RESOURCES, activeStreak, catName, categoryOf, dailyMissions, evolutionOf, levelInfo, recentActivities, summarizeDay } from '../lib/game';
import { fmtMinutes, num, relativeDay, todayKey } from '../lib/date';
import { isCloudConfigured, companionMessage } from '../lib/ai';
import { useT } from '../lib/useT';
import type { Page } from '../routes';

interface HomeProps {
  go: (page: Page) => void;
}

export default function Home({ go }: HomeProps) {
  const app = useApp();
  const { t, lang } = useT();
  const [formOpen, setFormOpen] = useState(false);
  const today = todayKey();
  const planet = app.data.planet;
  const level = useMemo(() => levelInfo(planet.totalXp), [planet.totalXp]);
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const todaySummary = useMemo(() => summarizeDay(app.data.activities, today), [app.data.activities, today]);
  const missions = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const activeMissions = missions.filter((m) => !m.claimed).slice(0, 2);
  const message = useMemo(() => companionMessage(app.data, today), [app.data, today]);
  const streak = useMemo(() => activeStreak(app.data.activities, today), [app.data.activities, today]);
  const recent = useMemo(() => recentActivities(app.data.activities, 4), [app.data.activities]);
  const hasAnyActivity = app.data.activities.length > 0;
  const cloud = isCloudConfigured(app.data);

  return (
    <div className="page">
      <header className="home-top">
        <div className="brand">
          <span className="brand-orb" aria-hidden="true" />
          <div>
            <h1 className="brand-name ltr">ORYTH</h1>
            <p className="brand-sub">{t('app.tagline')}</p>
          </div>
        </div>
        <span className="stage-pill">{t('c.level', { n: num(level.level, lang) })}</span>
      </header>

      <section className="card ai-card" aria-label={t('home.companion')}>
        <div className="ai-head">
          <span className="ai-avatar ai-avatar-pulse" aria-hidden="true">
            <Icon name="sparkles" size={18} color="#dff3ff" />
          </span>
          <div className="grow">
            <p className="strong" style={{ fontSize: 14 }}>{t('home.companion')}</p>
            <p className="tiny muted">{cloud ? t('home.companionCloud') : t('home.companionLocal')}</p>
          </div>
          <button type="button" className="mini-btn" aria-label={t('ai.title')} onClick={() => go('ai')}>
            <Icon name="next" size={18} />
          </button>
        </div>
        <p className="small" style={{ lineHeight: 1.85 }}>{message}</p>
        <div className="row">
          <button type="button" className="btn btn-sm btn-primary grow" onClick={() => go('ai')}>
            <Icon name="sparkles" size={15} />
            {t('home.chat')}
          </button>
          <button type="button" className="btn btn-sm grow" onClick={() => go('activities')}>
            <Icon name="plus" size={15} />
            {t('home.addWithCompanion')}
          </button>
        </div>
      </section>

      <section className="planet-hero" aria-label={t('home.planet')}>
        <Planet
          evolution={evolution}
          variant="home"
          quality={app.data.prefs.quality}
          motion={app.data.prefs.motion}
          dev={planet.dev}
        />
        <div className="planet-hero-caption">
          <span className="planet-name">{t('home.planet')}</span>
          <span className="planet-hint">{t('home.planetHint')}</span>
        </div>
      </section>

      <section className="card" aria-label={t('home.statusAria')}>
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
          <p className="strong" style={{ fontSize: 13.5 }}>
            {t('home.todayCount', { n: num(todaySummary.completed.length, lang) })}
            {streak > 1 ? ` ${t('home.streak', { n: num(streak, lang) })}` : ''}
          </p>
          <p className="tiny muted">
            {fmtMinutes(todaySummary.minutes, lang)} · {num(todaySummary.xp, lang)} XP
            {todaySummary.pending.length > 0 ? ` ${t('home.pending', { n: num(todaySummary.pending.length, lang) })}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setFormOpen(true)}>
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
          {t('home.develop')}
        </button>
        <button type="button" className="btn grow" onClick={() => go('explorer')}>
          <Icon name="planet" size={16} />
          {t('home.explorer')}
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
        <section className="card">
          <h2 className="section-title">{t('home.welcomeTitle')}</h2>
          <p className="small muted" style={{ marginTop: 6, lineHeight: 1.9 }}>{t('home.welcomeText')}</p>
          <div className="row wrap" style={{ marginTop: 11 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                app.loadSample();
                app.notify(t('home.sampleLoaded'));
              }}
            >
              {t('home.loadSample')}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setFormOpen(true)}>
              {t('home.firstActivity')}
            </button>
          </div>
        </section>
      )}

      <ActivityForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
