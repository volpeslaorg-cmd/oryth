import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../state';
import Sheet from '../components/Sheet';
import {
  addDays,
  faClock,
  faNum,
  formatMinutes,
  makeTime,
  minutesBetween,
  todayKey,
} from '../lib/date';
import { CATEGORIES, IMPORTANCE_LABELS, categoryOf } from '../lib/planet';
import type { CategoryId, Importance } from '../types';

type Mode = 'manual' | 'timer' | 'duration';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const IMPORTANCES: Importance[] = [1, 2, 3, 4, 5];

function nowTime(): { h: number; m: number } {
  const d = new Date();
  return { h: d.getHours(), m: Math.floor(d.getMinutes() / 5) * 5 };
}

function TimeSheet({
  open,
  value,
  title,
  onClose,
  onConfirm,
}: {
  open: boolean;
  value: string;
  title: string;
  onClose: () => void;
  onConfirm: (time: string) => void;
}) {
  const [h, setH] = useState(9);
  const [m, setM] = useState(0);

  useEffect(() => {
    if (!open) return;
    const [hh, mm] = value.split(':').map(Number);
    setH(Number.isFinite(hh) ? hh : 9);
    setM(Number.isFinite(mm) ? Math.floor(mm / 5) * 5 : 0);
  }, [open, value]);

  return (
    <Sheet
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary btn-block" onClick={() => onConfirm(makeTime(h, m))}>
          تأیید ساعت {faNum(h).padStart(2, '۰')}:{faNum(m).padStart(2, '۰')}
        </button>
      }
    >
      <div className="time-display" dir="ltr">
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}
      </div>
      <p className="picker-label">ساعت</p>
      <div className="time-grid">
        {HOURS.map((x) => (
          <button
            key={x}
            type="button"
            className={h === x ? 'time-cell active' : 'time-cell'}
            onClick={() => setH(x)}
          >
            {faNum(x).padStart(2, '۰')}
          </button>
        ))}
      </div>
      <p className="picker-label">دقیقه</p>
      <div className="time-grid time-grid-min">
        {MINUTES.map((x) => (
          <button
            key={x}
            type="button"
            className={m === x ? 'time-cell active' : 'time-cell'}
            onClick={() => setM(x)}
          >
            {faNum(x).padStart(2, '۰')}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export default function RecordPage() {
  const app = useApp();
  const [mode, setMode] = useState<Mode>('manual');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<CategoryId>('mind');
  const [importance, setImportance] = useState<Importance>(3);
  const [date, setDate] = useState(todayKey());

  const initial = nowTime();
  const [start, setStart] = useState(makeTime(initial.h, initial.m));
  const [end, setEnd] = useState(makeTime(initial.h + 1, initial.m));
  const [timeSheet, setTimeSheet] = useState<null | 'start' | 'end'>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);

  // تایمر
  const [running, setRunning] = useState(false);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [accMs, setAccMs] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);
  const elapsedMs = accMs + (running && startAt !== null ? Math.max(0, now - startAt) : 0);

  // تاریخ و مدت
  const [durH, setDurH] = useState('0');
  const [durM, setDurM] = useState('30');

  const startTimer = () => {
    setStartAt(Date.now());
    setNow(Date.now());
    setRunning(true);
  };
  const pauseTimer = () => {
    setAccMs(elapsedMs);
    setStartAt(null);
    setRunning(false);
  };
  const resetTimer = () => {
    setRunning(false);
    setStartAt(null);
    setAccMs(0);
    setNow(Date.now());
  };

  const manualMinutes = minutesBetween(start, end);
  const timerMinutes = elapsedMs > 0 ? Math.max(1, Math.ceil(elapsedMs / 60000)) : 0;
  const durationMinutes = (Number(durH) || 0) * 60 + (Number(durM) || 0);
  const minutes = mode === 'manual' ? manualMinutes : mode === 'timer' ? timerMinutes : durationMinutes;

  const today = todayKey();
  const yesterday = addDays(today, -1);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      app.notify('یک عنوان برای فعالیت بنویس.');
      return;
    }
    if (minutes < 1) {
      app.notify(
        mode === 'timer'
          ? 'اول تایمر را شروع کن.'
          : mode === 'manual'
            ? 'ساعت پایان باید بعد از شروع باشد.'
            : 'مدت فعالیت را مشخص کن.',
      );
      return;
    }
    if (!date) {
      app.notify('تاریخ را انتخاب کن.');
      return;
    }
    const created = app.addActivity({
      title: cleanTitle,
      note,
      category,
      date,
      minutes,
      importance,
      startTime: mode === 'manual' ? start : undefined,
      endTime: mode === 'manual' ? end : undefined,
    });
    if (!created) return;
    app.notify(`ثبت شد ✓  +${faNum(created.xp)} XP و ${faNum(created.crystals)} کریستال`);
    setTitle('');
    setNote('');
    if (mode === 'timer') resetTimer();
  };

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2 className="page-title">ثبت فعالیت</h2>
          <p className="muted small">هر کاری که برای رشدت انجام می‌دهی ثبت کن تا سیاره‌ات زنده‌تر شود.</p>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="روش ثبت">
        {(
          [
            ['manual', 'دستی'],
            ['timer', 'تایمر'],
            ['duration', 'تاریخ و مدت'],
          ] as [Mode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? 'seg active' : 'seg'}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="card form-card" onSubmit={submit} autoComplete="off">
        <div className="field">
          <label htmlFor="act-title">عنوان فعالیت</label>
          <input
            id="act-title"
            className="input"
            type="text"
            maxLength={80}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="مثلاً: مطالعهٔ کتاب، پیاده‌روی، کد نوشتن"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="field">
          <label>دسته‌بندی</label>
          <button type="button" className="select-btn" onClick={() => setCategoryOpen(true)}>
            <span className={`activity-icon cat-${category}`} aria-hidden="true">
              {categoryOf(category).icon}
            </span>
            <span className="select-btn-body">
              <span className="select-btn-value">{categoryOf(category).name}</span>
              <span className="muted small">{categoryOf(category).hint}</span>
            </span>
            <span className="chev" aria-hidden="true">
              ‹
            </span>
          </button>
        </div>

        {mode === 'manual' && (
          <div className="field">
            <label>زمان شروع و پایان</label>
            <div className="time-row">
              <button type="button" className="time-btn" onClick={() => setTimeSheet('start')}>
                <span className="muted small">شروع</span>
                <span className="time-btn-value" dir="ltr">
                  {start.split(':')[0]}:{start.split(':')[1]}
                </span>
              </button>
              <span className="time-sep" aria-hidden="true">
                ←
              </span>
              <button type="button" className="time-btn" onClick={() => setTimeSheet('end')}>
                <span className="muted small">پایان</span>
                <span className="time-btn-value" dir="ltr">
                  {end.split(':')[0]}:{end.split(':')[1]}
                </span>
              </button>
            </div>
            <p className={manualMinutes > 0 ? 'hint hint-info' : 'hint'}>
              {manualMinutes > 0
                ? `مدت فعالیت: ${formatMinutes(manualMinutes)}`
                : 'ساعت پایان باید بعد از شروع باشد.'}
            </p>
          </div>
        )}

        {mode === 'timer' && (
          <div className="field">
            <label>تایمر</label>
            <div className="timer-box">
              <span className="timer-clock" dir="ltr">
                {faClock(elapsedMs / 1000)}
              </span>
              <div className="timer-actions">
                {!running ? (
                  <button type="button" className="btn btn-primary" onClick={startTimer}>
                    {elapsedMs > 0 ? 'ادامه' : 'شروع'}
                  </button>
                ) : (
                  <button type="button" className="btn" onClick={pauseTimer}>
                    توقف
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={resetTimer}
                  disabled={elapsedMs === 0 && !running}
                >
                  از نو
                </button>
              </div>
              <p className="hint">
                {running
                  ? 'در حال ثبت زمان هستی. وقتی کارت تمام شد توقف یا ذخیره کن.'
                  : elapsedMs > 0
                    ? `زمان ثبت‌شده: ${formatMinutes(timerMinutes)}`
                    : 'دکمهٔ شروع را بزن. می‌توانی وسط کار توقف کنی و بعد ادامه بدهی.'}
              </p>
            </div>
          </div>
        )}

        {mode === 'duration' && (
          <div className="field">
            <label>مدت فعالیت</label>
            <div className="dur-quick">
              {[15, 30, 45, 60, 90, 120].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={
                    (Number(durH) || 0) * 60 + (Number(durM) || 0) === v ? 'chip active' : 'chip'
                  }
                  onClick={() => {
                    setDurH(String(Math.floor(v / 60)));
                    setDurM(String(v % 60));
                  }}
                >
                  {formatMinutes(v)}
                </button>
              ))}
            </div>
            <div className="two-col">
              <div className="field">
                <label htmlFor="dur-h">ساعت</label>
                <input
                  id="dur-h"
                  className="input"
                  type="number"
                  min={0}
                  max={23}
                  inputMode="numeric"
                  value={durH}
                  onChange={(e) => setDurH(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dur-m">دقیقه</label>
                <input
                  id="dur-m"
                  className="input"
                  type="number"
                  min={0}
                  max={59}
                  inputMode="numeric"
                  value={durM}
                  onChange={(e) => setDurM(e.target.value)}
                />
              </div>
            </div>
            {durationMinutes > 0 && <p className="hint hint-info">مدت فعالیت: {formatMinutes(durationMinutes)}</p>}
          </div>
        )}

        <div className="field">
          <label htmlFor="act-date">تاریخ</label>
          <div className="date-row">
            <input
              id="act-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
            />
            <button
              type="button"
              className={date === today ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
              onClick={() => setDate(today)}
            >
              امروز
            </button>
            <button
              type="button"
              className={date === yesterday ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
              onClick={() => setDate(yesterday)}
            >
              دیروز
            </button>
          </div>
        </div>

        <div className="field">
          <label>اهمیت این فعالیت برای تو</label>
          <div className="importance-row">
            {IMPORTANCES.map((v) => (
              <button
                key={v}
                type="button"
                className={importance === v ? 'imp-btn active' : 'imp-btn'}
                aria-pressed={importance === v}
                onClick={() => setImportance(v)}
              >
                <span className="imp-num">{faNum(v)}</span>
                <span className="imp-label">{IMPORTANCE_LABELS[v]}</span>
              </button>
            ))}
          </div>
          <p className="hint">کارهای مهم‌تر XP بیشتری به سیاره می‌دهند.</p>
        </div>

        <div className="field">
          <label htmlFor="act-note">توضیحات (اختیاری)</label>
          <textarea
            id="act-note"
            className="input textarea"
            rows={2}
            maxLength={300}
            placeholder="چطور گذشت؟ چه چیزی یاد گرفتی؟"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="reward-preview">
          <span>پاداش تقریبی این فعالیت</span>
          <strong>
            {minutes > 0 ? `+${faNum(Math.max(5, Math.round((Math.min(minutes, 240) * 0.8 + 12) * (0.6 + importance * 0.2))))} XP` : '—'}
          </strong>
        </div>

        <button type="submit" className="btn btn-primary btn-block">
          ثبت فعالیت
        </button>
      </form>

      <Sheet open={categoryOpen} title="دستهٔ فعالیت را انتخاب کن" onClose={() => setCategoryOpen(false)}>
        <div className="cat-grid">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={category === c.id ? `cat-option active cat-${c.id}` : `cat-option cat-${c.id}`}
              onClick={() => {
                setCategory(c.id);
                setCategoryOpen(false);
              }}
            >
              <span className="cat-option-icon" aria-hidden="true">
                {c.icon}
              </span>
              <span className="cat-option-name">{c.name}</span>
              <span className="muted small">{c.hint}</span>
              {category === c.id && <span className="cat-check">✓</span>}
            </button>
          ))}
        </div>
      </Sheet>

      <TimeSheet
        open={timeSheet !== null}
        value={timeSheet === 'start' ? start : end}
        title={timeSheet === 'start' ? 'ساعت شروع' : 'ساعت پایان'}
        onClose={() => setTimeSheet(null)}
        onConfirm={(t) => {
          if (timeSheet === 'start') setStart(t);
          else if (timeSheet === 'end') setEnd(t);
          setTimeSheet(null);
        }}
      />
    </div>
  );
}
