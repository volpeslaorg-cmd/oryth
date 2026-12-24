import { useMemo, useState } from 'react';
import { useApp } from '../state';
import Sheet from '../components/Sheet';
import { faNum, faShort, faLong, formatMinutes, fromJalali, jalaliMonthDays, relativeDay, timeRangeText, toJalali, todayKey, weekdayFromSaturday } from '../lib/date';
import { dailyFeedback } from '../lib/planet';
import type { Activity } from '../types';

interface DayProps {
  onNavigate: (tab: 'record') => void;
}

export default function Day({ onNavigate }: DayProps) {
  const app = useApp();
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  const initial = toJalali(today);
  const [month, setMonth] = useState({ jy: initial.jy, jm: initial.jm });
  const [deleting, setDeleting] = useState<Activity | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const a of app.activities) {
      const list = map.get(a.date);
      if (list) list.push(a);
      else map.set(a.date, [a]);
    }
    for (const list of map.values()) {
      list.sort((x, y) => (x.startTime ?? '').localeCompare(y.startTime ?? '') || x.createdAt.localeCompare(y.createdAt));
    }
    return map;
  }, [app.activities]);

  const monthDays = jalaliMonthDays(month.jy, month.jm);
  const firstDayKey = fromJalali(month.jy, month.jm, 1);
  const offset = weekdayFromSaturday(firstDayKey);
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= monthDays; d++) cells.push(fromJalali(month.jy, month.jm, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const moveMonth = (delta: number) => {
    setMonth((m) => {
      let jm = m.jm + delta;
      let jy = m.jy;
      if (jm < 1) {
        jm = 12;
        jy -= 1;
      } else if (jm > 12) {
        jm = 1;
        jy += 1;
      }
      return { jy, jm };
    });
  };

  const dayActs = byDate.get(selected) ?? [];
  const totalMinutes = dayActs.reduce((s, a) => s + a.minutes, 0);
  const totalXp = dayActs.reduce((s, a) => s + a.xp, 0);
  const feedback = dailyFeedback(dayActs);
  const selectedJalali = toJalali(selected);

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2 className="page-title">روز من</h2>
          <p className="muted small">روزهایت را مرور کن، ثبت‌ها را ببین و پیشرفتت را بسنج.</p>
        </div>
      </div>

      <section className="card calendar-card" aria-label="تقویم">
        <div className="calendar-head">
          <button type="button" className="cal-nav" onClick={() => moveMonth(-1)} aria-label="ماه قبل">
            ›
          </button>
          <div className="calendar-title">
            <span>{faMonthName(month.jm)}</span>
            <span className="muted">{faNum(month.jy)}</span>
          </div>
          <button type="button" className="cal-nav" onClick={() => moveMonth(1)} aria-label="ماه بعد">
            ‹
          </button>
        </div>
        <div className="calendar-grid calendar-weekdays" aria-hidden="true">
          {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {cells.map((key, i) => {
            if (!key) return <span key={`b-${i}`} className="cal-cell cal-blank" />;
            const j = toJalali(key);
            const acts = byDate.get(key);
            const isToday = key === today;
            const isSelected = key === selected;
            const has = !!acts && acts.length > 0;
            const xp = acts ? acts.reduce((s, a) => s + a.xp, 0) : 0;
            const heat = Math.min(1, xp / 200);
            return (
              <button
                key={key}
                type="button"
                className={`cal-cell${isSelected ? ' selected' : ''}${isToday ? ' today' : ''}${has ? ' has' : ''}`}
                style={has ? { ['--heat' as string]: String(0.18 + heat * 0.5) } : undefined}
                aria-label={`${faLong(key)}${has ? `، ${faNum(acts.length)} فعالیت` : ''}`}
                aria-pressed={isSelected}
                onClick={() => setSelected(key)}
              >
                <span className="cal-num">{faNum(j.jd)}</span>
                {has && <span className="cal-dot" />}
              </button>
            );
          })}
        </div>
        <div className="calendar-legend">
          <span>
            <i className="legend-dot legend-today" /> امروز
          </span>
          <span>
            <i className="legend-dot legend-active" /> روز فعال
          </span>
        </div>
      </section>

      <section className="day-head" aria-label="خلاصه روز">
        <div>
          <h3>{relativeDay(selected)}</h3>
          <p className="muted small">
            {faLong(selected)} · {faNum(selectedJalali.jd)} {faMonthName(selectedJalali.jm)}
          </p>
        </div>
        {selected !== today && (
          <button type="button" className="btn btn-xs" onClick={() => setSelected(today)}>
            رفتن به امروز
          </button>
        )}
      </section>

      <div className="day-stats">
        <div className="card day-stat">
          <span className="day-stat-label">فعالیت‌ها</span>
          <span className="day-stat-value">{faNum(dayActs.length)}</span>
        </div>
        <div className="card day-stat">
          <span className="day-stat-label">زمان</span>
          <span className="day-stat-value">{formatMinutes(totalMinutes)}</span>
        </div>
        <div className="card day-stat">
          <span className="day-stat-label">XP</span>
          <span className="day-stat-value">{faNum(totalXp)}</span>
        </div>
      </div>

      <section className={`card feedback-card tone-${feedback.tone}`} aria-label="بازخورد روز">
        <span className="feedback-icon" aria-hidden="true">
          {feedback.tone === 'great' ? '🌟' : feedback.tone === 'good' ? '🌿' : feedback.tone === 'calm' ? '🛰️' : '🌙'}
        </span>
        <div>
          <h3>بازخورد روز · {feedback.mood}</h3>
          <p>{feedback.text}</p>
        </div>
      </section>

      <section aria-label="فعالیت‌های این روز">
        <div className="section-head">
          <h3>فعالیت‌های {relativeDay(selected)}</h3>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('record')}>
            + ثبت فعالیت
          </button>
        </div>
        {dayActs.length === 0 ? (
          <div className="card empty">
            <span className="empty-icon" aria-hidden="true">
              🛰️
            </span>
            <p>در این روز هنوز فعالیتی ثبت نکرده‌ای.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('record')}>
              ثبت یک فعالیت
            </button>
          </div>
        ) : (
          <ul className="card activity-list">
            {dayActs.map((a) => (
              <li key={a.id} className="activity-item">
                <span className={`activity-icon cat-${a.category}`} aria-hidden="true">
                  {categoryIcon(a.category)}
                </span>
                <div className="activity-body">
                  <div className="activity-title-row">
                    <span className="activity-title">{a.title}</span>
                    <span className="xp-badge">+{faNum(a.xp)} XP</span>
                  </div>
                  <div className="activity-meta">
                    <span>{categoryName(a.category)}</span>
                    <span>·</span>
                    <span>{formatMinutes(a.minutes)}</span>
                    {a.startTime && (
                      <>
                        <span>·</span>
                        <span dir="ltr">{timeRangeText(a.startTime, a.endTime)}</span>
                      </>
                    )}
                  </div>
                  {a.note && <p className="activity-note">{a.note}</p>}
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`حذف ${a.title}`}
                  onClick={() => setDeleting(a)}
                >
                  🗑
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="hint center">{faShort(today)} · جمعاً {faNum(app.activities.length)} فعالیت</p>
      </section>

      <Sheet
        open={deleting !== null}
        title="حذف فعالیت؟"
        onClose={() => setDeleting(null)}
        footer={
          <div className="row">
            <button
              type="button"
              className="btn btn-danger-solid"
              onClick={() => {
                if (deleting) {
                  app.removeActivity(deleting.id);
                  app.notify('فعالیت حذف شد');
                }
                setDeleting(null);
              }}
            >
              حذف کن
            </button>
            <button type="button" className="btn" onClick={() => setDeleting(null)}>
              لغو
            </button>
          </div>
        }
      >
        {deleting && (
          <p className="sheet-text">
            «{deleting.title}» حذف می‌شود و XP و منابعی که به سیاره داده هم برمی‌گردد.
          </p>
        )}
      </Sheet>
    </div>
  );
}

function faMonthName(jm: number): string {
  return ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'][jm - 1] ?? '';
}

function categoryIcon(id: Activity['category']): string {
  return { mind: '📚', body: '🏃', work: '🛠️', art: '🎨', calm: '🧘', social: '🤝' }[id];
}

function categoryName(id: Activity['category']): string {
  return {
    mind: 'ذهن و یادگیری',
    body: 'بدن و سلامت',
    work: 'کار و سازندگی',
    art: 'هنر و خلاقیت',
    calm: 'آرامش و درون',
    social: 'رابطه و مهربانی',
  }[id];
}
