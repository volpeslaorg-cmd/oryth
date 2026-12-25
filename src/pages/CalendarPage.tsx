import { useMemo, useState } from 'react';
import type { Activity } from '../types';
import { useApp } from '../state';
import {
  JALALI_MONTHS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  addDays,
  faLong,
  faNum,
  faShort,
  formatMinutes,
  fromJalali,
  jalaliMonthDays,
  timeRangeText,
  toJalali,
  todayKey,
  weekdayFromSaturday,
} from '../lib/date';
import { categoryOf, dailyMissions, summarizeDay } from '../lib/game';
import ActivityForm from '../components/ActivityForm';
import { ConfirmModal, PageHeader, RewardPills } from '../components/Common';

type View = 'month' | 'week' | 'day';

export default function CalendarPage() {
  const app = useApp();
  const today = todayKey();
  const [view, setView] = useState<View>('month');
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => {
    const j = toJalali(today);
    return { jy: j.jy, jm: j.jm };
  });
  const [catFilter, setCatFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [showEvent, setShowEvent] = useState(false);

  const actsByDate = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const a of app.data.activities) {
      if (catFilter !== 'all' && a.category !== catFilter) continue;
      const arr = map.get(a.date) ?? [];
      arr.push(a);
      map.set(a.date, arr);
    }
    return map;
  }, [app.data.activities, catFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof app.data.events>();
    for (const e of app.data.events) {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return map;
  }, [app.data.events]);

  const daySummary = useMemo(() => summarizeDay(
    catFilter === 'all' ? app.data.activities : app.data.activities.filter((a) => a.category === catFilter),
    selected,
  ), [app.data.activities, selected, catFilter]);

  const dayMissions = useMemo(() => dailyMissions(app.data, selected), [app.data, selected]);
  const dayEvents = eventsByDate.get(selected) ?? [];

  const monthDays = useMemo(() => {
    const first = fromJalali(cursor.jy, cursor.jm, 1);
    const lead = weekdayFromSaturday(first);
    const total = jalaliMonthDays(cursor.jy, cursor.jm);
    const cells: (string | null)[] = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(fromJalali(cursor.jy, cursor.jm, d));
    return cells;
  }, [cursor]);

  const weekDates = useMemo(() => {
    const start = addDays(selected, -weekdayFromSaturday(selected));
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selected]);

  const shiftMonth = (delta: number) => {
    setCursor((c) => {
      let jm = c.jm + delta;
      let jy = c.jy;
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

  const goToday = () => {
    const j = toJalali(today);
    setCursor({ jy: j.jy, jm: j.jm });
    setSelected(today);
  };

  const openAdd = (date: string) => {
    setEditing(null);
    setSelected(date);
    setFormOpen(true);
  };

  const dayCell = (key: string | null, idx: number) => {
    if (!key) return <div key={`b-${idx}`} className="cal-day blank" />;
    const j = toJalali(key);
    const acts = actsByDate.get(key) ?? [];
    const hasDone = acts.some((a) => a.completed);
    const hasPending = acts.some((a) => !a.completed);
    const hasEvent = (eventsByDate.get(key)?.length ?? 0) > 0;
    const cls = ['cal-day'];
    if (key === today) cls.push('today');
    if (key === selected) cls.push('selected');
    if (key > today) cls.push('future');
    return (
      <button
        key={key}
        type="button"
        className={cls.join(' ')}
        aria-label={faLong(key)}
        aria-pressed={key === selected}
        onClick={() => setSelected(key)}
        onDoubleClick={() => openAdd(key)}
      >
        <span>{faNum(j.jd)}</span>
        <span className="cal-dots">
          {hasDone && <i className="cal-dot" />}
          {hasPending && <i className="cal-dot pending" />}
          {hasEvent && <i className="cal-dot event" />}
        </span>
      </button>
    );
  };

  return (
    <div className="page">
      <PageHeader
        title="تقویم"
        sub="روزها، فعالیت‌ها و رویدادهای تو"
        action={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAdd(selected)}>
            + ثبت
          </button>
        }
      />

      <div className="segmented" role="tablist" aria-label="نمای تقویم">
        {(
          [
            ['month', 'ماهانه'],
            ['week', 'هفتگی'],
            ['day', 'روزانه'],
          ] as [View, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'seg active' : 'seg'} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'month' && (
        <section className="card">
          <div className="cal-head">
            <div className="cal-nav">
              <button type="button" className="mini-btn" aria-label="ماه بعد" onClick={() => shiftMonth(1)}>
                ›
              </button>
              <button type="button" className="mini-btn" aria-label="ماه قبل" onClick={() => shiftMonth(-1)}>
                ‹
              </button>
            </div>
            <div className="cal-month">
              {JALALI_MONTHS[cursor.jm - 1]} {faNum(cursor.jy)}
            </div>
            <button type="button" className="link-btn" onClick={goToday}>
              امروز
            </button>
          </div>
          <div className="cal-grid" style={{ marginTop: 12 }}>
            {WEEKDAYS_SHORT.map((w, i) => (
              <div key={i} className="cal-wd">
                {w}
              </div>
            ))}
            {monthDays.map(dayCell)}
          </div>
        </section>
      )}

      {view === 'week' && (
        <section className="card">
          <div className="row between" style={{ marginBottom: 10 }}>
            <button type="button" className="mini-btn" aria-label="هفته قبل" onClick={() => setSelected(addDays(selected, -7))}>
              ‹
            </button>
            <span className="strong small">
              {faShort(weekDates[0])} تا {faShort(weekDates[6])}
            </span>
            <button type="button" className="mini-btn" aria-label="هفته بعد" onClick={() => setSelected(addDays(selected, 7))}>
              ›
            </button>
          </div>
          <div className="cal-week">
            {weekDates.map((key) => {
              const j = toJalali(key);
              const acts = (actsByDate.get(key) ?? []).filter((a) => a.completed).length;
              const cls = ['cal-week-day'];
              if (key === today) cls.push('today');
              if (key === selected) cls.push('selected');
              return (
                <button key={key} type="button" className={cls.join(' ')} onClick={() => setSelected(key)}>
                  <span>{WEEKDAYS[weekdayFromSaturday(key)].slice(0, 1)}</span>
                  <b>{faNum(j.jd)}</b>
                  <span className="tiny dim">{acts > 0 ? faNum(acts) : '·'}</span>
                </button>
              );
            })}
          </div>
          <p className="tiny muted center" style={{ marginTop: 10 }}>
            مجموع هفته: {faNum(weekDates.reduce((s, d) => s + (actsByDate.get(d) ?? []).filter((a) => a.completed).length, 0))} فعالیت
          </p>
        </section>
      )}

      {view === 'day' && (
        <section className="card card-tight">
          <div className="row between">
            <button type="button" className="mini-btn" aria-label="روز قبل" onClick={() => setSelected(addDays(selected, -1))}>
              ‹
            </button>
            <span className="strong">{faLong(selected)}</span>
            <button type="button" className="mini-btn" aria-label="روز بعد" onClick={() => setSelected(addDays(selected, 1))}>
              ›
            </button>
          </div>
        </section>
      )}

      <div className="scroll-x" aria-label="فیلتر دسته">
        <button type="button" className={catFilter === 'all' ? 'chip active' : 'chip'} onClick={() => setCatFilter('all')}>
          همه
        </button>
        {app.categories.map((c) => (
          <button key={c.id} type="button" className={catFilter === c.id ? 'chip active' : 'chip'} onClick={() => setCatFilter(c.id)}>
            <span>{c.icon}</span>
            {c.name}
          </button>
        ))}
      </div>

      <section className="card" aria-label={`جزئیات ${faLong(selected)}`}>
        <div className="section-head">
          <h2 className="section-title">{selected === today ? 'امروز' : faLong(selected)}</h2>
          <button type="button" className="link-btn" onClick={() => openAdd(selected)}>
            + فعالیت
          </button>
        </div>

        <div className="stat-grid" style={{ marginTop: 11 }}>
          <div className="stat-box">
            <p className="num">{faNum(daySummary.completed.length)}</p>
            <p className="lbl">فعالیت کامل</p>
          </div>
          <div className="stat-box">
            <p className="num">{faNum(daySummary.xp)}</p>
            <p className="lbl">XP روز</p>
          </div>
          <div className="stat-box">
            <p className="num">{formatMinutes(daySummary.minutes)}</p>
            <p className="lbl">زمان</p>
          </div>
          <div className="stat-box">
            <p className="num">{faNum(daySummary.pending.length)}</p>
            <p className="lbl">ناتمام</p>
          </div>
        </div>

        {daySummary.activities.length > 0 ? (
          <div className="act-list" style={{ marginTop: 12 }}>
            {daySummary.activities.map((a) => {
              const cat = categoryOf(app.data, a.category);
              return (
                <article key={a.id} className={a.completed ? 'act-card' : 'act-card pending'}>
                  <span className="act-icon" style={{ color: cat.color }}>{cat.icon}</span>
                  <div className="act-main">
                    <p className="act-title">{a.title}</p>
                    <div className="act-meta">
                      <span>{cat.name}</span>
                      {a.timeMode === 'manual' && a.startTime && a.endTime ? (
                        <span className="ltr">{timeRangeText(a.startTime, a.endTime)}</span>
                      ) : a.minutes > 0 ? (
                        <span>{faNum(a.minutes)} دقیقه</span>
                      ) : (
                        <span>بدون زمان</span>
                      )}
                      {!a.completed && <span className="badge badge-warn">ناتمام</span>}
                    </div>
                    {a.completed && (
                      <div className="act-rewards">
                        <RewardPills xp={a.xp} resources={a.resources} />
                      </div>
                    )}
                  </div>
                  <div className="act-actions">
                    <button
                      type="button"
                      className="mini-btn"
                      aria-label="ویرایش"
                      onClick={() => {
                        setEditing(a);
                        setFormOpen(true);
                      }}
                    >
                      ✎
                    </button>
                    <button type="button" className="mini-btn" aria-label="حذف" onClick={() => setDeleting(a)}>
                      🗑
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 12 }}>
            در این روز فعالیتی ثبت نشده است.
          </p>
        )}
      </section>

      <section className="card" aria-label="مأموریت‌های این روز">
        <div className="section-head">
          <h2 className="section-title">🎯 مأموریت‌های روز</h2>
          <span className="tiny dim">مهلت: پایان روز</span>
        </div>
        <div className="act-list" style={{ marginTop: 10 }}>
          {dayMissions.map((m) => (
            <div key={m.key} className={m.done ? 'mini-mission done' : 'mini-mission'}>
              <div className="row between">
                <span className="small strong">
                  {m.icon} {m.title}
                </span>
                <span className="tiny muted">
                  {faNum(m.progress)} / {faNum(m.target)}
                </span>
              </div>
              <div className="bar">
                <span style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label="رویدادهای مهم">
        <div className="section-head">
          <h2 className="section-title">📌 رویداد مهم</h2>
          <button type="button" className="link-btn" onClick={() => setShowEvent((v) => !v)}>
            {showEvent ? 'بستن' : '+ افزودن'}
          </button>
        </div>
        {showEvent && (
          <div className="row" style={{ marginTop: 10 }}>
            <input
              className="input grow"
              value={eventTitle}
              maxLength={80}
              placeholder="مثلاً امتحان مهم یا تولد دوست"
              onChange={(e) => setEventTitle(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (!eventTitle.trim()) return;
                app.addEvent({ date: selected, title: eventTitle });
                setEventTitle('');
                app.notify('رویداد به تقویم اضافه شد.');
              }}
            >
              ذخیره
            </button>
          </div>
        )}
        {dayEvents.length > 0 ? (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
            {dayEvents.map((e) => (
              <div key={e.id} className="row between mini-mission">
                <span className="small">📌 {e.title}</span>
                <button type="button" className="mini-btn" aria-label="حذف رویداد" onClick={() => app.deleteEvent(e.id)}>
                  🗑
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="tiny muted" style={{ marginTop: 8 }}>
            رویداد مهمی برای این روز ثبت نشده است.
          </p>
        )}
      </section>

      <ActivityForm
        open={formOpen}
        editing={editing}
        defaultDate={selected}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmModal
        open={deleting !== null}
        title="حذف فعالیت"
        text={deleting ? `فعالیت «${deleting.title}» حذف شود؟ پاداش‌های آن هم پس گرفته می‌شود.` : ''}
        confirmLabel="حذف کن"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            app.deleteActivity(deleting.id);
            app.notify('فعالیت حذف شد و پاداش‌ها بازمحاسبه شد.');
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}
