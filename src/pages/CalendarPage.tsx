import { useEffect, useMemo, useState } from 'react';
import type { Activity } from '../types';
import { useApp } from '../state';
import {
  addDays,
  calDaysInMonth,
  calFromKey,
  calKey,
  calLeadBlanks,
  calMonthLabel,
  calShift,
  calWeekdayHeaders,
  calWeekdayShort,
  fmtMinutes,
  longDate,
  num,
  shortDate,
  timeRangeText,
  toJalali,
  todayKey,
} from '../lib/date';
import { catName, categoryOf, dailyMissions, summarizeDay } from '../lib/game';
import { useT } from '../lib/useT';
import ActivityForm from '../components/ActivityForm';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';
import { ConfirmModal, MissionIcon, PageHeader, RewardPills } from '../components/Common';

type View = 'month' | 'week' | 'day';

export default function CalendarPage({ onAddActivity }: { onAddActivity: (date: string) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const today = todayKey();
  const [view, setView] = useState<View>('month');
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => calFromKey(today, lang));
  const [catFilter, setCatFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [showEvent, setShowEvent] = useState(false);

  // با تغییر زبان، تقویم شمسی/میلادی عوض می‌شود
  useEffect(() => {
    setCursor(calFromKey(selected, lang));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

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

  const daySummary = useMemo(
    () =>
      summarizeDay(
        catFilter === 'all' ? app.data.activities : app.data.activities.filter((a) => a.category === catFilter),
        selected,
      ),
    [app.data.activities, selected, catFilter],
  );

  const dayMissions = useMemo(() => dailyMissions(app.data, selected), [app.data, selected]);
  const dayEvents = eventsByDate.get(selected) ?? [];

  const monthDays = useMemo(() => {
    const lead = calLeadBlanks(cursor.year, cursor.month, lang);
    const total = calDaysInMonth(cursor.year, cursor.month, lang);
    const cells: (string | null)[] = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(calKey(cursor.year, cursor.month, d, lang));
    return cells;
  }, [cursor, lang]);

  const weekDates = useMemo(() => {
    const selectedDow = lang === 'en' ? new Date(selected + 'T00:00:00').getDay() : (new Date(selected + 'T00:00:00').getDay() + 1) % 7;
    const start = addDays(selected, -selectedDow);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selected, lang]);

  const goToday = () => {
    setCursor(calFromKey(today, lang));
    setSelected(today);
  };

  const openAdd = (date: string) => {
    setEditing(null);
    setFormOpen(false);
    setSelected(date);
    onAddActivity(date);
  };

  const dayCell = (key: string | null, idx: number) => {
    if (!key) return <div key={`b-${idx}`} className="cal-day blank" />;
    const dayNum = lang === 'en' ? Number(key.slice(8, 10)) : toJalali(key).jd;
    const acts = actsByDate.get(key) ?? [];
    const doneCount = acts.filter((a) => a.completed).length;
    const hasDone = doneCount > 0;
    const hasPending = acts.some((a) => !a.completed);
    const hasEvent = (eventsByDate.get(key)?.length ?? 0) > 0;
    const cls = ['cal-day'];
    if (doneCount > 0) cls.push(`activity-intensity-${Math.min(10, doneCount)}`);
    if (key === today) cls.push('today');
    if (key === selected) cls.push('selected');
    if (key > today) cls.push('future');
    return (
      <button
        key={key}
        type="button"
        className={cls.join(' ')}
        aria-label={longDate(key, lang)}
        aria-pressed={key === selected}
        onClick={() => setSelected(key)}
        onDoubleClick={() => openAdd(key)}
      >
        <span>{num(dayNum, lang)}</span>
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
        title={t('cal.title')}
        action={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAdd(selected)}>
            {t('home.add')}
          </button>
        }
      />

      <div className="segmented" role="tablist" aria-label={t('cal.viewAria')}>
        {(
          [
            ['month', 'cal.month'],
            ['week', 'cal.week'],
            ['day', 'cal.day'],
          ] as const
        ).map(([id, labelKey]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'seg active' : 'seg'} onClick={() => setView(id)}>
            {t(labelKey)}
          </button>
        ))}
      </div>

      {view === 'month' && (
        <section className="card">
          <div className="cal-head">
            <div className="cal-nav">
              <button type="button" className="mini-btn" aria-label={t('cal.nextMonth')} onClick={() => setCursor((c) => calShift(c, 1))}>
                <Icon name="next" size={17} />
              </button>
              <button type="button" className="mini-btn" aria-label={t('cal.prevMonth')} onClick={() => setCursor((c) => calShift(c, -1))}>
                <Icon name="back" size={17} />
              </button>
            </div>
            <div className="cal-month">{calMonthLabel(cursor.year, cursor.month, lang)}</div>
            <button type="button" className="link-btn" onClick={goToday}>
              {t('cal.todayButton')}
            </button>
          </div>
          <div className="cal-grid" style={{ marginTop: 12 }}>
            {calWeekdayHeaders(lang).map((w, i) => (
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
            <button type="button" className="mini-btn" aria-label={t('cal.prevWeek')} onClick={() => setSelected(addDays(selected, -7))}>
              <Icon name="back" size={17} />
            </button>
            <span className="strong small">
              {shortDate(weekDates[0], lang)} – {shortDate(weekDates[6], lang)}
            </span>
            <button type="button" className="mini-btn" aria-label={t('cal.nextWeek')} onClick={() => setSelected(addDays(selected, 7))}>
              <Icon name="next" size={17} />
            </button>
          </div>
          <div className="cal-week">
            {weekDates.map((key) => {
              const acts = (actsByDate.get(key) ?? []).filter((a) => a.completed).length;
              const cls = ['cal-week-day'];
              if (key === today) cls.push('today');
              if (key === selected) cls.push('selected');
              return (
                <button key={key} type="button" className={cls.join(' ')} onClick={() => setSelected(key)}>
                  <span>{calWeekdayShort(key, lang)}</span>
                  <b>{num(lang === 'en' ? Number(key.slice(8, 10)) : toJalali(key).jd, lang)}</b>
                  <span className="tiny dim">{acts > 0 ? num(acts, lang) : '·'}</span>
                </button>
              );
            })}
          </div>
          <p className="tiny muted center" style={{ marginTop: 10 }}>
            {t('cal.weekTotal', {
              n: num(weekDates.reduce((s, d) => s + (actsByDate.get(d) ?? []).filter((a) => a.completed).length, 0), lang),
            })}
          </p>
        </section>
      )}

      {view === 'day' && (
        <section className="card card-tight">
          <div className="row between">
            <button type="button" className="mini-btn" aria-label={t('cal.prevDay')} onClick={() => setSelected(addDays(selected, -1))}>
              <Icon name="back" size={17} />
            </button>
            <span className="strong">{longDate(selected, lang)}</span>
            <button type="button" className="mini-btn" aria-label={t('cal.nextDay')} onClick={() => setSelected(addDays(selected, 1))}>
              <Icon name="next" size={17} />
            </button>
          </div>
        </section>
      )}

      <div className="scroll-x" aria-label={t('cal.filterAria')}>
        <button type="button" className={catFilter === 'all' ? 'chip active' : 'chip'} onClick={() => setCatFilter('all')}>
          {t('c.all')}
        </button>
        {app.categories.map((c) => (
          <button key={c.id} type="button" className={catFilter === c.id ? 'chip active' : 'chip'} onClick={() => setCatFilter(c.id)}>
            <CategoryIcon categoryId={c.id} color={c.color} size={15} />
            {catName(c, lang)}
          </button>
        ))}
      </div>

      <section className="card" aria-label={t('cal.detailsAria', { date: longDate(selected, lang) })}>
        <div className="section-head">
          <h2 className="section-title">{selected === today ? t('c.today') : longDate(selected, lang)}</h2>
          <button type="button" className="link-btn" onClick={() => openAdd(selected)}>
            {t('cal.addActivity')}
          </button>
        </div>

        <div className="stat-grid" style={{ marginTop: 11 }}>
          <div className="stat-box">
            <p className="num">{num(daySummary.completed.length, lang)}</p>
            <p className="lbl">{t('cal.completed')}</p>
          </div>
          <div className="stat-box">
            <p className="num">{num(daySummary.xp, lang)}</p>
            <p className="lbl">{t('cal.dayXp')}</p>
          </div>
          <div className="stat-box">
            <p className="num">{fmtMinutes(daySummary.minutes, lang)}</p>
            <p className="lbl">{t('cal.time')}</p>
          </div>
          <div className="stat-box">
            <p className="num">{num(daySummary.pending.length, lang)}</p>
            <p className="lbl">{t('cal.pendingCount')}</p>
          </div>
        </div>

        {daySummary.activities.length > 0 ? (
          <div className="act-list" style={{ marginTop: 12 }}>
            {daySummary.activities.map((a) => {
              const cat = categoryOf(app.data, a.category);
              return (
                <article key={a.id} className={a.completed ? 'act-card' : 'act-card pending'}>
                  <span className="act-icon" style={{ color: cat.color }}>
                    <CategoryIcon categoryId={cat.id} color={cat.color} size={19} />
                  </span>
                  <div className="act-main">
                    <p className="act-title">{a.title}</p>
                    <div className="act-meta">
                      <span>{catName(cat, lang)}</span>
                      {a.timeMode === 'manual' && a.startTime && a.endTime ? (
                        <span className="ltr">{timeRangeText(a.startTime, a.endTime, lang)}</span>
                      ) : a.minutes > 0 ? (
                        <span>{t('c.min', { n: num(a.minutes, lang) })}</span>
                      ) : (
                        <span>{t('c.noTime')}</span>
                      )}
                      {!a.completed && <span className="badge badge-warn">{t('c.pending')}</span>}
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
                      aria-label={t('act.editAria')}
                      onClick={() => {
                        setEditing(a);
                        setFormOpen(true);
                      }}
                    >
                      <Icon name="edit" size={16} />
                    </button>
                    <button type="button" className="mini-btn" aria-label={t('act.deleteAria')} onClick={() => setDeleting(a)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 12 }}>
            {t('cal.noActivity')}
          </p>
        )}
      </section>

      <section className="card" aria-label={t('cal.missionsTitle')}>
        <div className="section-head">
          <h2 className="section-title">{t('cal.missionsTitle')}</h2>
          <span className="tiny dim">{t('cal.missionsDeadline')}</span>
        </div>
        <div className="act-list" style={{ marginTop: 10 }}>
          {dayMissions.map((m) => (
            <div key={m.key} className={m.done ? 'mini-mission done' : 'mini-mission'}>
              <div className="row between">
                <span className="small strong row" style={{ gap: 6 }}>
                  <MissionIcon name={m.icon} category={m.category} size={16} />
                  {m.title}
                </span>
                <span className="tiny muted">
                  {num(m.progress, lang)} / {num(m.target, lang)}
                </span>
              </div>
              <div className="bar">
                <span style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label={t('cal.eventsTitle')}>
        <div className="section-head">
          <h2 className="section-title">{t('cal.eventsTitle')}</h2>
          <button type="button" className="link-btn" onClick={() => setShowEvent((v) => !v)}>
            {showEvent ? t('c.close') : t('cal.addEvent')}
          </button>
        </div>
        {showEvent && (
          <div className="row" style={{ marginTop: 10 }}>
            <input
              className="input grow"
              value={eventTitle}
              maxLength={80}
              placeholder={t('cal.eventPlaceholder')}
              onChange={(e) => setEventTitle(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (!eventTitle.trim()) return;
                app.addEvent({ date: selected, title: eventTitle });
                setEventTitle('');
                app.notify(t('cal.eventSaved'));
              }}
            >
              {t('c.save')}
            </button>
          </div>
        )}
        {dayEvents.length > 0 ? (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
            {dayEvents.map((e) => (
              <div key={e.id} className="row between mini-mission">
                <span className="small row" style={{ gap: 6 }}>
                  <Icon name="tag" size={14} />
                  {e.title}
                </span>
                <button type="button" className="mini-btn" aria-label={t('cal.deleteEventAria')} onClick={() => app.deleteEvent(e.id)}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="tiny muted" style={{ marginTop: 8 }}>
            {t('cal.noEvents')}
          </p>
        )}
      </section>

      <ActivityForm
        open={formOpen && editing !== null}
        editing={editing}
        defaultDate={selected}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmModal
        open={deleting !== null}
        title={t('act.deleteTitle')}
        text={deleting ? t('act.deleteText', { title: deleting.title }) : ''}
        confirmLabel={t('c.delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            app.deleteActivity(deleting.id);
            app.notify(t('act.deleted'));
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}
