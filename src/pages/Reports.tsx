import { useMemo, useState } from 'react';
import { useApp } from '../state';
import {
  RESOURCES,
  RESOURCE_IDS,
  activeStreak,
  categoryOf,
  dailyMissions,
  evolutionOf,
  levelInfo,
  rangeSummary,
  stageOf,
} from '../lib/game';
import { addDays, faNum, faShort, formatMinutes, todayKey } from '../lib/date';
import { buildInsights } from '../lib/ai';
import { PageHeader, ResourcePills } from '../components/Common';

type Mode = 'daily' | 'weekly' | 'monthly';

interface Bucket {
  label: string;
  xp: number;
  minutes: number;
  count: number;
}

export default function Reports({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const today = todayKey();
  const [mode, setMode] = useState<Mode>('daily');

  const completed = useMemo(() => app.data.activities.filter((a) => a.completed), [app.data.activities]);

  const { buckets, rangeDates, prevDates } = useMemo(() => {
    const b: Bucket[] = [];
    let dates: string[] = [];
    let prev: string[] = [];
    if (mode === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = addDays(today, -i);
        dates.push(d);
        const acts = completed.filter((a) => a.date === d);
        b.push({
          label: faShort(d).split(' ')[0],
          xp: acts.reduce((s, a) => s + a.xp, 0),
          minutes: acts.reduce((s, a) => s + a.minutes, 0),
          count: acts.length,
        });
      }
      prev = Array.from({ length: 7 }, (_, i) => addDays(today, -7 - i));
    } else if (mode === 'weekly') {
      dates = Array.from({ length: 42 }, (_, i) => addDays(today, -i));
      for (let w = 5; w >= 0; w--) {
        const start = addDays(today, -(w * 7 + 6));
        const end = addDays(today, -w * 7);
        const acts = completed.filter((a) => a.date >= start && a.date <= end);
        b.push({
          label: faShort(start).split(' ')[0],
          xp: acts.reduce((s, a) => s + a.xp, 0),
          minutes: acts.reduce((s, a) => s + a.minutes, 0),
          count: acts.length,
        });
      }
      prev = Array.from({ length: 42 }, (_, i) => addDays(today, -42 - i));
    } else {
      dates = Array.from({ length: 180 }, (_, i) => addDays(today, -i));
      for (let m = 5; m >= 0; m--) {
        const start = addDays(today, -((m + 1) * 30 - 1));
        const end = addDays(today, -m * 30);
        const acts = completed.filter((a) => a.date >= start && a.date <= end);
        b.push({
          label: faShort(start).split(' ')[0],
          xp: acts.reduce((s, a) => s + a.xp, 0),
          minutes: acts.reduce((s, a) => s + a.minutes, 0),
          count: acts.length,
        });
      }
      prev = Array.from({ length: 180 }, (_, i) => addDays(today, -180 - i));
    }
    return { buckets: b, rangeDates: dates, prevDates: prev };
  }, [completed, mode, today]);

  const current = useMemo(() => rangeSummary(completed, rangeDates), [completed, rangeDates]);
  const previous = useMemo(() => rangeSummary(completed, prevDates), [completed, prevDates]);
  const maxXp = Math.max(10, ...buckets.map((x) => x.xp));

  const resources = useMemo(() => {
    const set = new Set(rangeDates);
    const res = { knowledge: 0, life: 0, energy: 0, matter: 0 };
    for (const a of completed) {
      if (!set.has(a.date)) continue;
      for (const id of RESOURCE_IDS) res[id] += a.resources[id];
    }
    return res;
  }, [completed, rangeDates]);

  const gameResources = useMemo(() => {
    // منابع به‌دست‌آمده از فعالیت‌ها در بازه
    const out: Record<string, number> = {};
    for (const id of RESOURCE_IDS) out[id] = resources[id];
    return out;
  }, [resources]);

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
  const stage = stageOf(app.data.planet);
  const streak = activeStreak(app.data.activities, today);
  const xpDelta = current.xp - previous.xp;
  const modeLabel = mode === 'daily' ? '۷ روز اخیر' : mode === 'weekly' ? '۶ هفتهٔ اخیر' : '۶ ماه اخیر';

  return (
    <div className="page">
      <PageHeader title="گزارش‌ها" sub="تحلیل واقعی پیشرفت تو" onBack={onBack} />

      <div className="segmented" role="tablist" aria-label="بازهٔ گزارش">
        {(
          [
            ['daily', 'روزانه'],
            ['weekly', 'هفتگی'],
            ['monthly', 'ماهانه'],
          ] as [Mode, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'seg active' : 'seg'} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="section-head">
          <h2 className="section-title">نمودار XP · {modeLabel}</h2>
          <span className="tiny dim">حداکثر {faNum(maxXp)} XP</span>
        </div>
        <div className="chart" style={{ marginTop: 8 }}>
          {buckets.map((b, i) => (
            <div key={i} className={i === buckets.length - 1 ? 'chart-col today' : 'chart-col'} title={`${faNum(b.xp)} XP`}>
              <div className="chart-bar" style={{ height: `${Math.max(3, Math.round((b.xp / maxXp) * 100))}%` }} />
              <span className="chart-label">{b.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-box">
          <p className="num">{faNum(current.xp)}</p>
          <p className="lbl">XP در بازه</p>
        </div>
        <div className="stat-box">
          <p className="num" style={{ color: xpDelta >= 0 ? 'var(--good)' : 'var(--bad)' }}>
            {xpDelta >= 0 ? '+' : '−'}{faNum(Math.abs(xpDelta))}
          </p>
          <p className="lbl">نسبت به بازهٔ قبل</p>
        </div>
        <div className="stat-box">
          <p className="num">{formatMinutes(current.minutes)}</p>
          <p className="lbl">زمان فعالیت</p>
        </div>
        <div className="stat-box">
          <p className="num">{faNum(current.completed)}</p>
          <p className="lbl">فعالیت کامل</p>
        </div>
        <div className="stat-box">
          <p className="num">{faNum(current.activeDays)}</p>
          <p className="lbl">روز فعال</p>
        </div>
        <div className="stat-box">
          <p className="num">{faNum(streak)}</p>
          <p className="lbl">روز پیوسته</p>
        </div>
      </div>

      <section className="card card-tight">
        <p className="strong small">منابعی که در این بازه جمع کردی</p>
        <div className="act-rewards" style={{ marginTop: 8 }}>
          <ResourcePills resources={resources} />
        </div>
        <p className="tiny dim" style={{ marginTop: 6 }}>
          موجودی کنونی: دانش {faNum(gameResources.knowledge)} · زندگی {faNum(gameResources.life)} · انرژی {faNum(gameResources.energy)} · ماده {faNum(gameResources.matter)}
        </p>
      </section>

      {byCategory.length > 0 && (
        <section className="card card-tight">
          <p className="strong small">فعالیت به تفکیک دسته</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 9 }}>
            {byCategory.map(([id, info]) => {
              const cat = categoryOf(app.data, id);
              const pct = Math.round((info.count / Math.max(1, current.completed)) * 100);
              return (
                <div key={id}>
                  <div className="row between" style={{ fontSize: 12.5 }}>
                    <span>
                      {cat.icon} {cat.name}
                    </span>
                    <span className="tiny muted">
                      {faNum(info.count)} فعالیت · {formatMinutes(info.minutes)}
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
        <p className="strong small">امروز</p>
        <p className="tiny muted" style={{ marginTop: 6, lineHeight: 1.9 }}>
          سیاره در سطح {faNum(level.level)} و مرحلهٔ «{stage.stage.name}» است (پیشرفت ظاهری {faNum(Math.round(evolutionOf(app.data.planet) * 100))}٪).
          مأموریت‌های امروز: {todayMissions.map((m) => `${m.title} ${m.done ? '✓' : `${faNum(m.progress)}/${faNum(m.target)}`}`).join(' · ')}.
        </p>
        <p className="tiny muted" style={{ marginTop: 6 }}>
          فعالیت‌های ناتمام: {faNum(app.data.activities.filter((a) => !a.completed).length)}
        </p>
      </section>

      {insights.length > 0 && (
        <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <p className="strong small">بازخورد همراه</p>
          {insights.slice(0, 3).map((i, idx) => (
            <p key={idx} className="tiny muted" style={{ lineHeight: 1.85 }}>
              <span className="strong" style={{ color: 'var(--text)' }}>{i.icon} {i.title}:</span> {i.text}
            </p>
          ))}
        </section>
      )}

      <p className="tiny dim center">
        {RESOURCES.map((r) => `${r.icon} ${r.name}`).join(' · ')}
      </p>
    </div>
  );
}
