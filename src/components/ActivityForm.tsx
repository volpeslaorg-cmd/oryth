import { useEffect, useMemo, useRef, useState } from 'react';
import type { Activity, Importance, TimeMode } from '../types';
import { useApp } from '../state';
import { catName, categoryOf, importanceLabel } from '../lib/game';
import { effectiveMinutes, scoreActivity } from '../lib/scoring';
import { addDays, clockText, isValidDateKey, longDate, minutesBetween, num, todayKey } from '../lib/date';
import { parseActivityText } from '../lib/ai';
import { validateActivityTime } from '../lib/activity-time';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import Sheet from './Sheet';
import CategoryIcon from './CategoryIcon';
import Icon from './Icon';
import { AnimatedCheckbox, RewardPills } from './Common';

interface Props {
  open: boolean;
  onClose: () => void;
  editing?: Activity | null;
  defaultDate?: string;
  defaultAiOpen?: boolean;
  inline?: boolean;
}

const IMPORTANCE_OPTIONS: Importance[] = [1, 2, 3, 4, 5];

const TOPIC_PRESETS: Record<string, { fa: string[]; en: string[] }> = {
  learn: { fa: ['ریاضی', 'علوم', 'زیست‌شناسی', 'فیزیک', 'شیمی', 'فارسی', 'عربی', 'انگلیسی', 'مطالعات اجتماعی', 'پیام‌های آسمانی', 'قرآن', 'تاریخ', 'جغرافیا', 'برنامه‌نویسی', 'نجوم', 'مطالعه آزاد'], en: ['Mathematics', 'Science', 'Biology', 'Physics', 'Chemistry', 'Persian', 'Arabic', 'English', 'Social Studies', 'Religious Studies', 'Quran', 'History', 'Geography', 'Programming', 'Astronomy', 'Reading'] },
  kindness: { fa: ['کمک به خانواده', 'کمک به دیگران', 'آموزش به دیگران', 'دلجویی', 'کار داوطلبانه', 'مراقبت از دیگران'], en: ['Helping family', 'Helping others', 'Teaching others', 'Checking in', 'Volunteering', 'Caring for someone'] },
  health: { fa: ['پیاده‌روی', 'دویدن', 'تمرین ورزشی', 'حرکات کششی', 'دوچرخه‌سواری', 'مدیتیشن', 'استراحت و خواب', 'تغذیه سالم'], en: ['Walking', 'Running', 'Workout', 'Stretching', 'Cycling', 'Meditation', 'Rest and sleep', 'Healthy eating'] },
  art: { fa: ['طراحی', 'نقاشی', 'موسیقی', 'نوشتن', 'عکاسی', 'ساخت کاردستی', 'تمرین هنری'], en: ['Drawing', 'Painting', 'Music', 'Writing', 'Photography', 'Crafting', 'Art practice'] },
  environment: { fa: ['آبیاری گیاهان', 'پاکسازی محیط', 'بازیافت', 'صرفه‌جویی در آب', 'کاهش مصرف انرژی', 'مراقبت از حیوانات'], en: ['Watering plants', 'Cleaning an area', 'Recycling', 'Saving water', 'Reducing energy use', 'Caring for animals'] },
  responsibility: { fa: ['مرتب‌کردن اتاق', 'کارهای خانه', 'برنامه‌ریزی', 'مدیریت زمان', 'انجام وظایف', 'مدیریت مالی', 'سامان‌دهی وسایل'], en: ['Tidying my room', 'Household tasks', 'Planning', 'Time management', 'Completing responsibilities', 'Managing money', 'Organizing belongings'] },
};

function loadCustomTopics(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem('oryth:activity-topics:v1');
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed as Record<string, string[]> : {};
  } catch { return {}; }
}

const TIME_MODES: { id: TimeMode; key: TKey }[] = [
  { id: 'none', key: 'af.mode.none' },
  { id: 'manual', key: 'af.mode.manual' },
  { id: 'timer', key: 'af.mode.timer' },
];

export default function ActivityForm({ open, onClose, editing, defaultDate, defaultAiOpen, inline = false }: Props) {
  const app = useApp();
  const { t, lang } = useT();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('learn');
  const [date, setDate] = useState(todayKey());
  const [timeMode, setTimeMode] = useState<TimeMode>('none');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [importance, setImportance] = useState<Importance>(3);
  const [importancePickerOpen, setImportancePickerOpen] = useState(false);
  const [completed, setCompleted] = useState(true);
  const [note, setNote] = useState('');
  const [aiText, setAiText] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiAssisted, setAiAssisted] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [customTopics, setCustomTopics] = useState<Record<string, string[]>>(() => loadCustomTopics());
  const [newTopic, setNewTopic] = useState('');
  const [showNewTopic, setShowNewTopic] = useState(false);
  const [topicPickerOpen, setTopicPickerOpen] = useState(false);
  const tickRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const formAnchorRef = useRef<HTMLElement | null>(null);

  // مقداردهی اولیه هنگام باز شدن
  useEffect(() => {
    if (!open) { savingRef.current = false; return; }
    savingRef.current = false;
    if (editing) {
      setTitle(editing.title);
      setCategory(editing.category);
      setDate(editing.date);
      setTimeMode(editing.timeMode);
      setStartTime(editing.startTime ?? '');
      setEndTime(editing.endTime ?? '');
      setTimerMinutes(editing.minutes);
      setImportance(editing.importance);
      setCompleted(editing.completed);
      setNote(editing.note ?? '');
      setAiAssisted(editing.aiAssisted === true);
    } else {
      setTitle('');
      setCategory('learn');
      setDate(defaultDate ?? todayKey());
      setTimeMode('none');
      setStartTime('');
      setEndTime('');
      setTimerMinutes(0);
      setImportance(3);
      setCompleted(true);
      setNote('');
      setAiAssisted(false);
    }
    setTimerRunning(false);
    setTimerSeconds(0);
    setAiText('');
    setAiOpen(defaultAiOpen === true);
    setShowNewCat(false);
    setNewCat('');
    setShowNewTopic(false);
    setNewTopic('');
    setTopicPickerOpen(false);
    setImportancePickerOpen(false);
  }, [open, editing, defaultDate, defaultAiOpen]);

  useEffect(() => {
    try { localStorage.setItem('oryth:activity-topics:v1', JSON.stringify(customTopics)); } catch { /* ignore */ }
  }, [customTopics]);

  // When the inline form is opened from Calendar or the activity list, bring it into view every time.
  useEffect(() => {
    if (!open || !inline) return;
    const frame = window.requestAnimationFrame(() => {
      formAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, inline, editing]);

  // تایمر
  useEffect(() => {
    if (!timerRunning) return;
    tickRef.current = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => {
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
    };
  }, [timerRunning]);

  const minutes = useMemo(() => {
    if (timeMode === 'manual') {
      if (startTime && endTime) return minutesBetween(startTime, endTime);
      return 0;
    }
    if (timeMode === 'timer') return Math.max(timerMinutes, Math.round(timerSeconds / 60));
    return 0;
  }, [timeMode, startTime, endTime, timerMinutes, timerSeconds]);

  const manualEndDate = timeMode === 'manual' && startTime && endTime && endTime <= startTime ? addDays(date, 1) : date;

  const preview = useMemo(() => {
    const cat = categoryOf(app.data, category);
    return scoreActivity({ minutes, importance, completed, weights: cat.weights });
  }, [app.data, category, minutes, importance, completed]);

  if (!open) return null;

  const applyAi = () => {
    if (!aiText.trim()) {
      app.notify(t('cs.needText'));
      return;
    }
    const draft = parseActivityText(aiText, app.data);
    setTitle(draft.title);
    setCategory(draft.category);
    setDate(draft.date);
    setTimeMode(draft.timeMode);
    setStartTime(draft.startTime ?? '');
    setEndTime(draft.endTime ?? '');
    setTimerMinutes(draft.minutes);
    setTimerSeconds(0);
    setImportance(draft.importance);
    setAiAssisted(true);
    setAiOpen(false);
    app.notify(t('af.aiReady'));
  };

  const save = () => {
    setTimerRunning(false);
    if (tickRef.current !== null) { window.clearInterval(tickRef.current); tickRef.current = null; }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      app.notify(t('af.needTitle'));
      return;
    }
    if (!isValidDateKey(date) || date > todayKey()) {
      app.notify(t('af.futureDate'));
      return;
    }
    if (timeMode === 'manual' && (!startTime || !endTime)) {
      app.notify(t('af.needTimes'));
      return;
    }
    const timeValidation = validateActivityTime(app.data.activities, {
      date,
      startTime: timeMode === 'manual' ? startTime : undefined,
      endTime: timeMode === 'manual' ? endTime : undefined,
      minutes,
      timeMode,
    }, editing?.id);
    if (timeValidation.futureTime) {
      app.notify(lang === 'fa' ? 'زمان شروع یا پایان فعالیت نمی‌تواند در آینده باشد.' : 'The activity start or end time cannot be in the future.');
      return;
    }
    if (timeValidation.zeroManualDuration) {
      app.notify(lang === 'fa' ? 'زمان شروع و پایان نمی‌توانند یکسان باشند.' : 'Start and end times cannot be identical.');
      return;
    }
    if (timeValidation.overLimitDate) {
      app.notify(lang === 'fa'
        ? `مجموع زمان فعالیت‌های ${longDate(timeValidation.overLimitDate, lang)} نمی‌تواند بیشتر از ۲۴ ساعت باشد.`
        : `Total activity time on ${longDate(timeValidation.overLimitDate, lang)} cannot exceed 24 hours.`);
      return;
    }
    if (timeValidation.overlaps && !window.confirm(lang === 'fa'
      ? 'این فعالیت با زمان یک فعالیت ثبت‌شده هم‌پوشانی دارد. با این حال ثبت شود؟'
      : 'This activity overlaps an existing activity. Save it anyway?')) return;
    if (minutes > 12 * 60 && !window.confirm(t('af.longDurationConfirm', { m: num(minutes, lang) }))) {
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    const input = {
      title: cleanTitle,
      note,
      category,
      date,
      startTime: timeMode === 'manual' ? startTime : timeMode === 'timer' ? (editing?.startTime ?? undefined) : undefined,
      endTime: timeMode === 'manual' ? endTime : timeMode === 'timer' ? (editing?.endTime ?? undefined) : undefined,
      minutes,
      timeMode,
      completed,
      importance,
      aiAssisted,
    };
    try {
      if (editing) {
        app.updateActivity(editing.id, input);
        app.notify(t('act.updated'));
      } else {
        app.addActivity(input);
        app.notify(completed ? t('act.added', { xp: num(preview.xp, lang) }) : t('act.planned'));
      }
      if (inline && !editing) {
        setTitle(''); setCategory('learn'); setDate(todayKey()); setTimeMode('none');
        setStartTime(''); setEndTime(''); setTimerMinutes(0); setTimerSeconds(0); setImportance(3);
        setCompleted(true); setNote(''); setAiText(''); setAiOpen(false); setAiAssisted(false); setTimerRunning(false);
      } else onClose();
    } catch (error) {
      app.notify(error instanceof Error ? error.message : (lang === 'fa' ? 'ثبت فعالیت انجام نشد.' : 'Could not save activity.'));
    } finally {
      savingRef.current = false;
    }
  };

  const createCategory = () => {
    const id = app.addCustomCategory(newCat);
    if (id) {
      setCategory(id);
      setNewCat('');
      setShowNewCat(false);
      app.notify(t('af.catCreated'));
    } else if (newCat.trim()) {
      app.notify(t('af.catExists'));
    }
  };

  const activeCats = app.categories;
  const presetTopics = TOPIC_PRESETS[category]?.[lang] ?? [];
  const availableTopics = [...presetTopics, ...(customTopics[category] ?? [])];
  const topicOptions = title && !availableTopics.includes(title) ? [title, ...availableTopics] : availableTopics;
  const addTopic = () => {
    const clean = newTopic.trim().slice(0, 80);
    if (!clean) return;
    setCustomTopics((prev) => ({ ...prev, [category]: [...new Set([...(prev[category] ?? []), clean])] }));
    setTitle(clean);
    setNewTopic('');
    setShowNewTopic(false);
  };

  return (
    <Sheet
      open={open}
      title={editing ? t('af.titleEdit') : t('af.titleNew')}
      onClose={onClose}
      inline={inline}
      footer={
        <>
          {!inline && <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('c.cancel')}
          </button>}
          <button type="button" className="btn btn-primary activity-save-action" onClick={save}>
            {editing ? t('c.saveChanges') : t('af.titleNew')}
          </button>
        </>
      }
    >
      {!editing && (
        <div className="card card-tight" style={{ padding: 11 }}>
          <button type="button" className="btn btn-primary btn-sm row" style={{ gap: 6, alignSelf: "flex-start" }} onClick={() => setAiOpen((v) => !v)}>
            <Icon name="sparkles" size={15} />
            {aiOpen ? t('af.aiClose') : t('af.aiOpen')}
          </button>
          {aiOpen && (
            <div className="field" style={{ marginTop: 9 }}>
              <textarea
                className="textarea"
                style={{ minHeight: 62 }}
                placeholder={t('af.aiPlaceholder')}
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
              />
              <button type="button" className="btn btn-sm btn-primary" onClick={applyAi}>
                {t('af.aiApply')}
              </button>
            </div>
          )}
        </div>
      )}

      <section ref={formAnchorRef} className="activity-entry-card">
      <div className="field">
        <label className="field-label" htmlFor="act-title">{t('af.fieldTitle')}</label>
        <div className="topic-picker">
          <button id="act-title" type="button" className={topicPickerOpen ? 'topic-picker-trigger open' : 'topic-picker-trigger'}
            aria-haspopup="listbox" aria-expanded={topicPickerOpen} aria-controls="activity-topic-options"
            onClick={() => setTopicPickerOpen((value) => !value)}>
            <span className={title ? 'topic-picker-value' : 'topic-picker-placeholder'}>
              {title || (lang === 'fa' ? 'انتخاب مبحث یا موضوع…' : 'Choose a subject or topic…')}
            </span>
            <Icon name="next" size={17} />
          </button>
          {topicPickerOpen && (
            <div id="activity-topic-options" className="topic-picker-menu" role="listbox" aria-label={lang === 'fa' ? 'موضوع فعالیت' : 'Activity topic'}>
              {topicOptions.map((topic) => (
                <button key={topic} type="button" role="option" aria-selected={title === topic}
                  className={title === topic ? 'topic-picker-option selected' : 'topic-picker-option'}
                  onClick={() => { setTitle(topic); setTopicPickerOpen(false); }}>
                  <span>{topic}</span>
                  {title === topic && <Icon name="check" size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="link-btn row" style={{ alignSelf: 'flex-start', gap: 6 }} onClick={() => setShowNewTopic((v) => !v)}>
          <Icon name="plus" size={14} />
          {lang === 'fa' ? 'ثبت مبحث یا موضوع جدید' : 'Add a new subject or topic'}
        </button>
        {showNewTopic && (
          <div className="row" style={{ gap: 7 }}>
            <input className="input grow" value={newTopic} maxLength={80} placeholder={lang === 'fa' ? 'نام مبحث یا موضوع جدید' : 'New subject or topic'} onChange={(e) => setNewTopic(e.target.value)} />
            <button type="button" className="btn btn-sm btn-primary" onClick={addTopic}>{lang === 'fa' ? 'ثبت' : 'Add'}</button>
          </div>
        )}
      </div>

      <div className="field">
        <span className="field-label">{t('af.fieldCategory')}</span>
        <div className="chip-row">
          {activeCats.map((c) => (
            <button
              key={c.id}
              type="button"
              className={category === c.id ? 'chip active' : 'chip'}
              onClick={() => { setCategory(c.id); setTitle(''); setShowNewTopic(false); }}
            >
              <span><CategoryIcon categoryId={c.id} color={c.color} size={15} /></span>
              {catName(c, lang)}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => setShowNewCat((v) => !v)}>
            {t('af.newCategory')}
          </button>
        </div>
        {showNewCat && (
          <div className="row" style={{ marginTop: 6 }}>
            <input
              className="input grow"
              value={newCat}
              maxLength={30}
              placeholder={t('af.newCategoryPlaceholder')}
              onChange={(e) => setNewCat(e.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={createCategory}>
              {t('af.create')}
            </button>
          </div>
        )}
      </div>

      </section>

      <div className="field activity-time-card">
        <span className="field-label">{t('af.fieldTime')}</span>
        <div className="segmented" role="tablist" aria-label={t('af.timeAria')}>
          {TIME_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={timeMode === mode.id}
              className={timeMode === mode.id ? 'seg active' : 'seg'}
              onClick={() => {
                setTimeMode(mode.id);
                if (mode.id !== 'timer') setTimerRunning(false);
              }}
            >
              {t(mode.key)}
            </button>
          ))}
        </div>

        {timeMode === 'manual' && (
          <div className="two-col" style={{ marginTop: 6 }}>
            <div className="field">
              <label className="field-label" htmlFor="act-start">
                {t('af.start')}
              </label>
              <input id="act-start" type="time" className="input ltr" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="act-end">
                {t('af.end')}
              </label>
              <input id="act-end" type="time" className="input ltr" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
            {startTime && endTime && (
              <div className="small muted" style={{ gridColumn: '1 / -1' }}>
                <p>{lang === 'fa' ? 'شروع' : 'Start'}: {longDate(date, lang)} · <span className="ltr">{startTime}</span></p>
                <p>{lang === 'fa' ? 'پایان' : 'End'}: {longDate(manualEndDate, lang)} · <span className="ltr">{endTime}</span></p>
                <p>{t('af.duration', { m: num(minutes, lang) })}</p>
              </div>
            )}
          </div>
        )}

        {timeMode === 'timer' && (
          <div className="card card-tight" style={{ marginTop: 6, textAlign: 'center' }}>
            <div className="timer-display">{clockText(timerSeconds + timerMinutes * 60, lang)}</div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setTimerRunning((v) => !v)}>
                {timerRunning ? t('af.timerStop') : t('af.timerStart')}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(0);
                  setTimerMinutes(0);
                }}
              >
                {t('af.timerReset')}
              </button>
            </div>
            <p className="tiny muted" style={{ marginTop: 6 }}>
              {t('af.timerRecorded', { m: num(minutes, lang) })}
            </p>
          </div>
        )}
      </div>

      <div className="two-col">
        <div className="field">
          <label className="field-label" htmlFor="act-date">
            {t('af.fieldDate')}
          </label>
          <div className="activity-date-control">
            <span className="activity-date-jalali" aria-live="polite">{longDate(date, lang)}</span>
            <input id="act-date" type="date" lang={lang === 'fa' ? 'fa-IR' : 'en'} className="input ltr" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <span className="field-label">{t('af.fieldImportance')}</span>
          <button type="button" className="importance-picker-trigger" aria-haspopup="dialog" aria-expanded={importancePickerOpen} onClick={() => setImportancePickerOpen(true)}>
            <span>{importanceLabel(importance, lang)}</span><Icon name="next" size={17} />
          </button>
        </div>
      </div>

      <Sheet open={importancePickerOpen} title={t('af.fieldImportance')} onClose={() => setImportancePickerOpen(false)}>
        <div className="importance-picker-list" role="listbox" aria-label={t('af.fieldImportance')}>
          {IMPORTANCE_OPTIONS.map((n) => (
            <button key={n} type="button" role="option" aria-selected={importance === n}
              className={importance === n ? 'importance-picker-option selected' : 'importance-picker-option'}
              onClick={() => { setImportance(n); setImportancePickerOpen(false); }}>
              <span className="importance-picker-level">{n}</span>
              <span>{importanceLabel(n, lang)}</span>
              {importance === n && <Icon name="check" size={17} />}
            </button>
          ))}
        </div>
      </Sheet>

      <div className="field">
        <label className="field-label" htmlFor="act-note">
          {t('af.fieldNote')}
        </label>
        <textarea
          id="act-note"
          className="textarea"
          style={{ minHeight: 62 }}
          maxLength={400}
          placeholder={t('af.notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <AnimatedCheckbox
        id="act-completed"
        checked={completed}
        onChange={setCompleted}
        label={t('af.completed')}
      />

      <div className="reward-preview">
        {completed ? (
          minutes === 0 ? (
            <span className="small muted">{t('af.noTimeHint')}</span>
          ) : null
        ) : (
          <span className="small muted">{t('af.pendingHint')}</span>
        )}
        <RewardPills xp={preview.xp} resources={preview.resources} />
        <span className="tiny dim">{t('af.engineHint', { m: num(effectiveMinutes(minutes), lang) })}</span>
      </div>
    </Sheet>
  );
}
