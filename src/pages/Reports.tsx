import { useMemo, useState } from 'react';
import { useApp } from '../state';
import {
  activeStreak,
  catName,
  categoryOf,
  dailyMissions,
  evolutionOf,
  levelInfo,
  personalMissions,
  rangeSummary,
  totalDev,
} from '../lib/game';
import { addDays, dayNumber, fmtMinutes, num, parseKey, shortDate, todayKey } from '../lib/date';
import { buildInsights } from '../lib/ai';
import { LESSONS } from '../lib/lessons';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import { MissionIcon, PageHeader, ResourcePills, ResourceIcon } from '../components/Common';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';

type Mode = 'daily' | 'weekly' | 'monthly';

interface Bucket {
  label: string;
  xp: number;
  minutes: number;
  count: number;
}

const RANGE_KEYS: Record<Mode, TKey> = {
  daily: 'rep.range.daily',
  weekly: 'rep.range.weekly',
  monthly: 'rep.range.monthly',
};

function monthShortLabel(key: string, lang: 'fa' | 'en'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', { month: 'short' }).format(parseKey(key));
  } catch {
    return shortDate(key, lang);
  }
}

export default function Reports({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const today = todayKey();
  const [mode, setMode] = useState<Mode>('daily');

  const completed = useMemo(() => app.data.activities.filter((a) => a.completed), [app.data.activities]);

  const { buckets, rangeDates, prevDates } = useMemo(() => {
    const b: Bucket[] = [];
    let dates: string[] = [];
    let prev: string[] = [];
    const sum = (acts: { xp: number; minutes: number }[]) => ({
      xp: acts.reduce((s, a) => s + a.xp, 0),
      minutes: acts.reduce((s, a) => s + a.minutes, 0),
      count: acts.length,
    });
    if (mode === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = addDays(today, -i);
        dates.push(d);
        const acts = completed.filter((a) => a.date === d);
        b.push({ label: dayNumber(d, lang), ...sum(acts) });
      }
      prev = Array.from({ length: 7 }, (_, i) => addDays(today, -7 - i));
    } else if (mode === 'weekly') {
      dates = Array.from({ length: 42 }, (_, i) => addDays(today, -i));
      for (let w = 5; w >= 0; w--) {
        const start = addDays(today, -(w * 7 + 6));
        const end = addDays(today, -w * 7);
        const acts = completed.filter((a) => a.date >= start && a.date <= end);
        b.push({ label: shortDate(start, lang), ...sum(acts) });
      }
      prev = Array.from({ length: 42 }, (_, i) => addDays(today, -42 - i));
    } else {
      dates = Array.from({ length: 180 }, (_, i) => addDays(today, -i));
      for (let m = 5; m >= 0; m--) {
        const start = addDays(today, -((m + 1) * 30 - 1));
        const end = addDays(today, -m * 30);
        const acts = completed.filter((a) => a.date >= start && a.date <= end);
        b.push({ label: monthShortLabel(start, lang), ...sum(acts) });
      }
      prev = Array.from({ length: 180 }, (_, i) => addDays(today, -180 - i));
    }
    return { buckets: b, rangeDates: dates, prevDates: prev };
  }, [completed, mode, today, lang]);

  const current = useMemo(() => rangeSummary(completed, rangeDates), [completed, rangeDates]);
  const previous = useMemo(() => rangeSummary(completed, prevDates), [completed, prevDates]);
  const maxXp = Math.max(10, ...buckets.map((x) => x.xp));

  const resources = useMemo(() => {
    const set = new Set(rangeDates);
    const res = { knowledge: 0, life: 0, energy: 0, matter: 0 };
    for (const a of completed) {
      if (!set.has(a.date)) continue;
      res.knowledge += a.resources.knowledge;
      res.life += a.resources.life;
      res.energy += a.resources.energy;
      res.matter += a.resources.matter;
    }
    return res;
  }, [completed, rangeDates]);

  const byCategory = useMemo(() => {
    const set = new Set(rangeDates);
    const acts = completed.filter((a) => set.has(a.date));
    const map = new Map<string, { count: number; minutes: number }>();
    for (const a of acts) {
      const cur = map.get(a.category) ?? { count: 0, minutes: 0 };
      cur.count += 1;
      cur.minutes += a.minutes;
      map.set(a.category, cur);
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [completed, rangeDates]);

  const todayMissions = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const insights = useMemo(() => buildInsights(app.data, today), [app.data, today]);
  const level = levelInfo(app.data.planet.totalXp);
  const streak = activeStreak(app.data.activities, today);
  const dev = totalDev(app.data.planet);
  const goals = useMemo(() => personalMissions(app.data), [app.data]);
  const xpDelta = current.xp - previous.xp;
  const pendingCount = app.data.activities.filter((a) => !a.completed).length;
  const planet = app.data.planet;
  const stockText = (['knowledge', 'life', 'energy', 'matter'] as const)
    .map((id) => `${t(`res.${id}`)} ${num(planet.resources[id], lang)}`)
    .join(' · ');

  return (
    <div className="page">
      <PageHeader title={t('rep.title')} sub={t('rep.sub')} onBack={onBack} />

      <div className="segmented" role="tablist" aria-label={t('rep.modeAria')}>
        {(
          [
            ['daily', 'rep.daily'],
            ['weekly', 'rep.weekly'],
            ['monthly', 'rep.monthly'],
          ] as [Mode, TKey][]
        ).map(([id, labelKey]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'seg active' : 'seg'} onClick={() => setMode(id)}>
            {t(labelKey)}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="section-head">
          <h2 className="section-title">{mode === 'daily' ? t('rep.xpLast7Days') : t('rep.chartTitle', { range: t(RANGE_KEYS[mode]) })}</h2>
          <span className="tiny dim">{t('rep.chartMax', { n: num(maxXp, lang) })}</span>
        </div>
        {current.completed === 0 && buckets.every((b) => b.xp === 0) && (
          <p className="tiny muted" style={{ marginTop: 6 }}>{t('rep.noData')}</p>
        )}
        <div className="chart" style={{ marginTop: 8 }}>
          {buckets.map((b, i) => (
            <div key={i} className={i === buckets.length - 1 ? 'chart-col today' : 'chart-col'} title={`${num(b.xp, lang)} XP`}>
              <div className="chart-bar" style={{ height: `${Math.max(3, Math.round((b.xp / maxXp) * 100))}%` }} />
              <span className="chart-label">{b.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-box">
          <p className="num">{num(current.xp, lang)}</p>
          <p className="lbl">{t('rep.xpInRange')}</p>
        </div>
        <div className="stat-box">
          <p className="num" style={{ color: xpDelta >= 0 ? 'var(--good)' : 'var(--bad)' }}>
            {xpDelta >= 0 ? '+' : '−'}{num(Math.abs(xpDelta), lang)}
          </p>
          <p className="lbl">{t('rep.vsPrev')}</p>
        </div>
        <div className="stat-box">
          <p className="num">{fmtMinutes(current.minutes, lang)}</p>
          <p className="lbl">{t('rep.time')}</p>
        </div>
        <div className="stat-box">
          <p className="num">{num(current.completed, lang)}</p>
          <p className="lbl">{t('rep.completed')}</p>
        </div>
        <div className="stat-box">
          <p className="num">{num(current.activeDays, lang)}</p>
          <p className="lbl">{t('rep.activeDays')}</p>
        </div>
        <div className="stat-box">
          <p className="num">{num(streak, lang)}</p>
          <p className="lbl">{t('rep.streak')}</p>
        </div>
      </div>

      <section className="card card-tight">
        <p className="strong small">{t('rep.resourcesTitle')}</p>
        <div className="act-rewards" style={{ marginTop: 8 }}>
          <ResourcePills resources={resources} />
        </div>
        <p className="tiny dim" style={{ marginTop: 6 }}>
          {t('rep.stockTitle', { list: stockText })}
        </p>
        <p className="tiny muted" style={{ marginTop: 5, lineHeight: 1.8 }}>
          {t('rep.balanceNote')}
        </p>
      </section>

      {byCategory.length > 0 && (
        <section className="card card-tight">
          <p className="strong small">{t('rep.byCategory')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 9 }}>
            {byCategory.map(([id, info]) => {
              const cat = categoryOf(app.data, id);
              const pct = Math.round((info.count / Math.max(1, current.completed)) * 100);
              return (
                <div key={id}>
                  <div className="row between" style={{ fontSize: 12.5 }}>
                    <span className="row" style={{ gap: 6 }}>
                      <CategoryIcon categoryId={cat.id} color={cat.color} size={15} />
                      {catName(cat, lang)}
                    </span>
                    <span className="tiny muted">
                      {t('rep.catRow', { n: num(info.count, lang), time: fmtMinutes(info.minutes, lang) })}
                    </span>
                  </div>
                  <div className="bar" style={{ marginTop: 4 }}>
                    <span style={{ width: `${pct}%`, background: cat.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="card card-tight">
        <p className="strong small">{t('rep.today')}</p>
        <p className="tiny muted" style={{ marginTop: 6, lineHeight: 1.9 }}>
          {t('rep.planetLine', {
            level: num(level.level, lang),
            dev: num(dev, lang),
            pct: num(Math.round(evolutionOf(planet) * 100), lang),
          })}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 9 }}>
          {todayMissions.map((m) => (
            <div key={m.key} className="row between" style={{ fontSize: 12.5 }}>
              <span className="row" style={{ gap: 6 }}>
                <MissionIcon name={m.icon} category={m.category} size={15} />
                {m.title}
              </span>
              <span className="tiny muted">
                {m.done && !m.claimed ? <Icon name="check" size={14} color="var(--good)" /> : `${num(m.progress, lang)}/${num(m.target, lang)}`}
              </span>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ marginTop: 8 }}>
          {t('rep.pendingLine', { n: num(pendingCount, lang) })}
        </p>
      </section>

      <section className="card card-tight">
        <p className="strong small">{t('rep.goalsTitle')}</p>
        {goals.length === 0 ? (
          <p className="tiny muted" style={{ marginTop: 6 }}>{t('rep.goalsEmpty')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {goals.map((g) => {
              const pct = Math.min(100, Math.round((g.progress / g.target) * 100));
              return (
                <div key={g.key}>
                  <div className="row between" style={{ fontSize: 12.5 }}>
                    <span>{g.title}</span>
                    <span className="tiny muted">{t('rep.goalRow', { p: num(g.progress, lang), t: num(g.target, lang) })}</span>
                  </div>
                  <div className="bar" style={{ marginTop: 4 }}>
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card card-tight">
        <p className="strong small">{t('rep.achievementsTitle')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          <p className="tiny muted row" style={{ gap: 7 }}>
            <Icon name="building" size={15} />
            {t('rep.ach.structures', { n: num(dev, lang) })}
          </p>
          <p className="tiny muted row" style={{ gap: 7 }}>
            <Icon name="book" size={15} />
            {t('rep.ach.lessons', { n: num(app.data.planet.lessonsRead.length, lang), total: num(LESSONS.length, lang) })}
          </p>
          <p className="tiny muted row" style={{ gap: 7 }}>
            <Icon name="target" size={15} />
            {t('rep.ach.missions', { n: num(app.data.planet.missionsDone.length, lang) })}
          </p>
          <p className="tiny muted row" style={{ gap: 7 }}>
            <Icon name="flame" size={15} />
            {t('rep.ach.streak', { n: num(streak, lang) })}
          </p>
        </div>
      </section>

      {insights.length > 0 && (
        <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <p className="strong small">{t('rep.feedback')}</p>
          {insights.slice(0, 3).map((i, idx) => (
            <p key={idx} className="tiny muted row" style={{ lineHeight: 1.85, alignItems: 'flex-start', gap: 6 }}>
              <Icon name={i.icon} size={14} style={{ marginTop: 4 }} />
              <span>
                <span className="strong" style={{ color: 'var(--text)' }}>{i.title}:</span> {i.text}
              </span>
            </p>
          ))}
        </section>
      )}

      <p className="tiny dim center row" style={{ justifyContent: 'center', gap: 10 }}>
        {(['knowledge', 'life', 'energy', 'matter'] as const).map((id) => (
          <span key={id} className="row" style={{ gap: 4 }}>
            <ResourceIcon id={id} size={12} />
            {t(`res.${id}`)}
          </span>
        ))}
      </p>
    </div>
  );
}

