import { useMemo, useState } from 'react';
import { useApp } from '../state';
import { addDays, faNum, faShort, formatMinutes, relativeDay, toJalali, todayKey } from '../lib/date';
import {
  CATEGORIES,
  STAGES,
  dailyFeedback,
  levelInfo,
  overallStatus,
  stageOf,
} from '../lib/planet';
import type { LogKind } from '../types';

const RANGES = [7, 14, 30] as const;
type Range = (typeof RANGES)[number];

const LOG_ICONS: Record<LogKind, string> = {
  level: '⬆️',
  stage: '🪐',
  mission: '🎯',
  lesson: '📖',
  note: '✨',
};

export default function Reports() {
  const app = useApp();
  const today = todayKey();
  const [range, setRange] = useState<Range>(7);

  const status = useMemo(() => overallStatus(app.activities, today), [app.activities, today]);
  const level = useMemo(() => levelInfo(app.data.planet.totalXp), [app.data.planet.totalXp]);
  const stageInfo = useMemo(() => stageOf(app.data.planet.totalXp), [app.data.planet.totalXp]);
  const todayActs = useMemo(() => app.activities.filter((a) => a.date === today), [app.activities, today]);
  const feedback = useMemo(() => dailyFeedback(todayActs), [todayActs]);

  const rangeActs = useMemo(() => {
    const from = addDays(today, -(range - 1));
    return app.activities.filter((a) => a.date >= from && a.date <= today);
  }, [app.activities, range, today]);

  const chart = useMemo(() => {
    const days: { date: string; xp: number; minutes: number; count: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const date = addDays(today, -i);
      const acts = app.activities.filter((a) => a.date === date);
      days.push({
        date,
        xp: acts.reduce((s, a) => s + a.xp, 0),
        minutes: acts.reduce((s, a) => s + a.minutes, 0),
        count: acts.length,
      });
    }
    const maxXp = Math.max(1, ...days.map((d) => d.xp));
    return { days, maxXp };
  }, [app.activities, range, today]);

  const totals = useMemo(() => {
    const minutes = rangeActs.reduce((s, a) => s + a.minutes, 0);
    const xp = rangeActs.reduce((s, a) => s + a.xp, 0);
    const days = new Set(rangeActs.map((a) => a.date)).size;
    return { minutes, xp, days, count: rangeActs.length };
  }, [rangeActs]);

  const categoryStats = useMemo(() => {
    const rows = CATEGORIES.map((c) => {
      const acts = rangeActs.filter((a) => a.category === c.id);
      return {
        category: c,
        minutes: acts.reduce((s, a) => s + a.minutes, 0),
        xp: acts.reduce((s, a) => s + a.xp, 0),
        count: acts.length,
      };
    });
    const maxMinutes = Math.max(1, ...rows.map((r) => r.minutes));
    return { rows, maxMinutes };
  }, [rangeActs]);

  const logs = useMemo(() => [...app.data.planet.log].reverse().slice(0, 12), [app.data.planet.log]);

  if (app.activities.length === 0) {
    return (
      <div className="page">
        <div className="section-head">
          <div>
            <h2 className="page-title">گزارش‌ها</h2>
            <p className="muted small">تحلیل عملکردت از روی ثبت‌های واقعی.</p>
          </div>
        </div>
        <div className="card empty">
          <span className="empty-icon" aria-hidden="true">
            📊
          </span>
          <p>هنوز داده‌ای برای گزارش نیست.</p>
          <p className="muted small">اول چند فعالیت ثبت کن تا روند پیشرفتت اینجا شکل بگیرد.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2 className="page-title">گزارش‌ها</h2>
          <p className="muted small">همهٔ عددهای این صفحه از ثبت‌های واقعی خودت حساب می‌شوند.</p>
        </div>
      </div>

      <section className="card status-card" aria-label="وضعیت کلی">
        <div className="status-top">
          <div>
            <span className="status-label">وضعیت کلی هفته</span>
            <h3>{status.label}</h3>
          </div>
          <div className="status-streak">
            <span aria-hidden="true">🔥</span>
            <div>
              <strong>{faNum(status.streak)} روز</strong>
              <span>پیوسته</span>
            </div>
          </div>
        </div>
        <p className="status-desc">{status.description}</p>
        <div className="status-mini">
          <div>
            <strong>{faNum(status.activeDays)}</strong>
            <span>روز فعال در ۷ روز</span>
          </div>
          <div>
            <strong>{formatMinutes(status.totalMinutes)}</strong>
            <span>زمان فعالیت</span>
          </div>
          <div>
            <strong>{faNum(status.totalXp)}</strong>
            <span>XP هفته</span>
          </div>
        </div>
      </section>

      <section className={`card feedback-card tone-${feedback.tone}`} aria-label="بازخورد امروز">
        <span className="feedback-icon" aria-hidden="true">
          {feedback.tone === 'great' ? '🌟' : feedback.tone === 'good' ? '🌿' : feedback.tone === 'calm' ? '🛰️' : '🌙'}
        </span>
        <div>
          <h3>گزارش امروز · {feedback.mood}</h3>
          <p>{feedback.text}</p>
        </div>
      </section>

      <section className="card chart-card" aria-label="نمودار XP">
        <div className="chart-head">
          <h3>روند پیشرفت</h3>
          <div className="segmented small" role="group" aria-label="بازه گزارش">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? 'seg active' : 'seg'}
                onClick={() => setRange(r)}
              >
                {faNum(r)} روز
              </button>
            ))}
          </div>
        </div>
        <div className="chart-bars" role="img" aria-label={`نمودار XP در ${faNum(range)} روز گذشته`}>
          {chart.days.map((d, i) => {
            const showLabel = range === 7 || i === 0 || i === chart.days.length - 1 || i % 5 === 0;
            return (
              <div key={d.date} className="chart-col" title={`${faShort(d.date)}: ${faNum(d.xp)} XP`}>
                <div className="chart-bar-wrap">
                  <div
                    className={d.xp > 0 ? 'chart-bar' : 'chart-bar chart-bar-empty'}
                    style={{ height: d.xp > 0 ? `${Math.max(6, Math.round((d.xp / chart.maxXp) * 100))}%` : '3px' }}
                  />
                </div>
                <span className="chart-label">{showLabel ? faNum(toJalali(d.date).jd) : ''}</span>
              </div>
            );
          })}
        </div>
        <div className="chart-legend">
          <span className="legend-line" /> XP روزانه
          <span className="muted">· بیشترین روز: {faNum(chart.maxXp)} XP</span>
        </div>
        <div className="report-totals">
          <div>
            <strong>{faNum(totals.xp)}</strong>
            <span>XP</span>
          </div>
          <div>
            <strong>{formatMinutes(totals.minutes)}</strong>
            <span>زمان</span>
          </div>
          <div>
            <strong>{faNum(totals.count)}</strong>
            <span>فعالیت</span>
          </div>
          <div>
            <strong>{faNum(totals.days)}</strong>
            <span>روز فعال</span>
          </div>
        </div>
      </section>

      <section className="card cat-card" aria-label="عملکرد دسته‌ها">
        <h3>عملکرد در دسته‌ها · {faNum(range)} روز گذشته</h3>
        <div className="cat-stats">
          {categoryStats.rows.map(({ category, minutes, xp }) => (
            <div key={category.id} className="cat-stat-row">
              <div className="cat-stat-head">
                <span className={`activity-icon cat-${category.id}`} aria-hidden="true">
                  {category.icon}
                </span>
                <span className="cat-stat-name">{category.name}</span>
                <span className="cat-stat-value">
                  {minutes > 0 ? `${formatMinutes(minutes)} · ${faNum(xp)} XP` : 'بدون فعالیت'}
                </span>
              </div>
              <div className="bar">
                <span
                  className="bar-fill"
                  style={{
                    width: `${minutes > 0 ? Math.max(4, Math.round((minutes / categoryStats.maxMinutes) * 100)) : 0}%`,
                    background: category.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card evolution-card" aria-label="تکامل سیاره">
        <div className="evolution-head">
          <div>
            <span className="status-label">تاریخچهٔ تکامل سیاره</span>
            <h3>
              مرحلهٔ {faNum(stageInfo.stage.index)} از {faNum(STAGES.length)} · {stageInfo.stage.name}
            </h3>
            <p className="muted small">{stageInfo.stage.title}</p>
          </div>
          <div className="evolution-level">
            <span>سطح</span>
            <strong>{faNum(level.level)}</strong>
          </div>
        </div>
        <div className="bar">
          <span
            className="bar-fill bar-fill-cosmic"
            style={{ width: `${Math.round(stageInfo.progress * 100)}%` }}
          />
        </div>
        <p className="hint">
          {stageInfo.stage.index < STAGES.length
            ? `${faNum(STAGES[stageInfo.stage.index].minXp - app.data.planet.totalXp)} XP تا مرحلهٔ «${STAGES[stageInfo.stage.index].name}»`
            : 'سیاره‌ات به بالاترین مرحله رسیده است؛ همچنان به رشدش ادامه بده.'}
        </p>

        <h4 className="log-title">رویدادهای اخیر</h4>
        {logs.length === 0 ? (
          <p className="muted small">هنوز رویدادی ثبت نشده است.</p>
        ) : (
          <ul className="log-list">
            {logs.map((l) => (
              <li key={l.id} className="log-item">
                <span className="log-icon" aria-hidden="true">
                  {LOG_ICONS[l.kind]}
                </span>
                <div className="log-body">
                  <span className="log-text">{l.text}</span>
                  <span className="muted small">
                    {relativeDay(l.date)}
                    {typeof l.xp === 'number' && l.xp > 0 ? ` · +${faNum(l.xp)} XP` : ''}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
