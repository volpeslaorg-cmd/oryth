import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../state';
import Sheet from '../components/Sheet';
import { LESSONS } from '../lib/lessons';
import { faNum, formatMinutes, todayKey } from '../lib/date';
import { missionsForDate } from '../lib/planet';
import { exportBackup, sanitizeData } from '../lib/storage';
import type { AppData } from '../types';

type WorldTab = 'missions' | 'learn' | 'data';

export default function World() {
  const app = useApp();
  const [tab, setTab] = useState<WorldTab>('missions');
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | 'sample' | 'reset' | 'clearSample'>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const today = todayKey();
  const missions = useMemo(() => missionsForDate(app.data, today), [app.data, today]);
  const readCount = app.data.planet.lessonsRead.length;
  const totalMinutes = app.activities.reduce((s, a) => s + a.minutes, 0);
  const totalXpGained = app.activities.reduce((s, a) => s + a.xp, 0);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = sanitizeData(JSON.parse(await file.text()));
      if (!parsed) {
        app.notify('این فایل درست به نظر نمی‌رسد.');
        return;
      }
      setPendingImport(parsed);
    } catch {
      app.notify('خواندن فایل ممکن نشد.');
    }
  };

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2 className="page-title">جهان ORYTH</h2>
          <p className="muted small">مأموریت‌ها، آموزش نجوم و مدیریت داده‌های سیاره‌ات.</p>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="بخش‌های جهان">
        {(
          [
            ['missions', 'مأموریت‌ها'],
            ['learn', 'آموزش نجوم'],
            ['data', 'داده‌ها'],
          ] as [WorldTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'seg active' : 'seg'}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'missions' && (
        <section className="world-section" aria-label="مأموریت‌های امروز">
          <p className="hint">
            هر روز سه مأموریت تازه برایت آماده می‌شود. با کامل کردن هر کدام XP و منابع بیشتری به سیاره
            می‌رسد. مأموریت‌ها از روی فعالیت‌های واقعی همان روز حساب می‌شوند.
          </p>
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return (
              <div key={m.key} className={m.done ? 'card mission-card done' : 'card mission-card'}>
                <div className="mission-head">
                  <span className="mission-icon" aria-hidden="true">
                    {m.icon}
                  </span>
                  <div className="mission-body">
                    <h3>{m.title}</h3>
                    <p className="muted small">{m.description}</p>
                  </div>
                  <span className="xp-badge">+{faNum(m.reward)} XP</span>
                </div>
                <div className="mission-progress">
                  <div className="bar">
                    <span className="bar-fill bar-fill-cosmic" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="mission-progress-text">
                    {m.type === 'minutes'
                      ? `${faNum(m.progress)} از ${faNum(m.target)} دقیقه`
                      : `${faNum(m.progress)} از ${faNum(m.target)}`}
                  </span>
                </div>
                {m.claimed ? (
                  <button type="button" className="btn btn-sm btn-block" disabled>
                    ✓ دریافت شد
                  </button>
                ) : m.done ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-block"
                    onClick={() => {
                      app.claimMission(m.key, m.title, m.reward);
                      app.notify(`جایزهٔ مأموریت گرفته شد: +${faNum(m.reward)} XP`);
                    }}
                  >
                    دریافت جایزه +{faNum(m.reward)} XP و ۳ کریستال
                  </button>
                ) : (
                  <p className="mission-wait">با ثبت فعالیت‌های امروز کامل می‌شود.</p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {tab === 'learn' && (
        <section className="world-section" aria-label="آموزش نجوم">
          <p className="hint">
            هر درس کوتاه است و چند دقیقه بیشتر وقت نمی‌گیرد. خواندن هر درس برای اولین بار ۱۵ XP و یک
            کریستال به سیاره می‌دهد. {faNum(readCount)} از {faNum(LESSONS.length)} درس خوانده شده.
          </p>
          {LESSONS.map((lesson) => {
            const isOpen = openLesson === lesson.id;
            const isRead = app.data.planet.lessonsRead.includes(lesson.id);
            return (
              <article key={lesson.id} className={isRead ? 'card lesson-card read' : 'card lesson-card'}>
                <button
                  type="button"
                  className="lesson-head"
                  aria-expanded={isOpen}
                  onClick={() => setOpenLesson(isOpen ? null : lesson.id)}
                >
                  <span className="lesson-icon" aria-hidden="true">
                    {lesson.icon}
                  </span>
                  <span className="lesson-head-body">
                    <span className="lesson-title">{lesson.title}</span>
                    <span className="muted small">
                      {lesson.summary} · {faNum(lesson.minutes)} دقیقه
                    </span>
                  </span>
                  {isRead && (
                    <span className="lesson-read-badge" title="خوانده شده">
                      ✓
                    </span>
                  )}
                  <span className={isOpen ? 'chev chev-open' : 'chev'} aria-hidden="true">
                    ‹
                  </span>
                </button>
                {isOpen && (
                  <div className="lesson-body">
                    {lesson.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    <p className="lesson-fact">
                      <strong>✨ دانستنی:</strong> {lesson.fact}
                    </p>
                    {isRead ? (
                      <button type="button" className="btn btn-sm" disabled>
                        ✓ این درس را خوانده‌ای
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          app.completeLesson(lesson.id, lesson.title);
                          app.notify('درس کامل شد ✓  +۱۵ XP و ۱ کریستال');
                        }}
                      >
                        خواندم · دریافت ۱۵ XP
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab === 'data' && (
        <section className="world-section" aria-label="داده‌ها">
          {app.data.sampleActive && (
            <div className="banner">
              <span>🧪 الان با داده نمونه کار می‌کنی.</span>
              <button type="button" className="btn btn-sm" onClick={() => setConfirm('clearSample')}>
                پاک کردن نمونه
              </button>
            </div>
          )}
          <div className="data-grid">
            <div className="card data-stat">
              <strong>{faNum(app.activities.length)}</strong>
              <span>فعالیت ثبت‌شده</span>
            </div>
            <div className="card data-stat">
              <strong>{formatMinutes(totalMinutes)}</strong>
              <span>زمان کل فعالیت‌ها</span>
            </div>
            <div className="card data-stat">
              <strong>{faNum(app.data.planet.totalXp)}</strong>
              <span>XP سیاره</span>
            </div>
            <div className="card data-stat">
              <strong>{faNum(app.data.planet.crystals)}</strong>
              <span>کریستال</span>
            </div>
            <div className="card data-stat">
              <strong>{faNum(app.data.planet.stardust)}</strong>
              <span>غبار ستاره</span>
            </div>
            <div className="card data-stat">
              <strong>{faNum(totalXpGained)}</strong>
              <span>XP از فعالیت‌ها</span>
            </div>
          </div>

          <div className="card data-card">
            <p className="muted small">
              داده‌های تو فقط در همین مرورگر (localStorage) ذخیره می‌شوند. برای اطمینان، یک نسخهٔ پشتیبان
              بگیر.
            </p>
            <div className="row wrap">
              <button
                type="button"
                className="btn"
                disabled={app.activities.length === 0}
                onClick={() => {
                  exportBackup(app.data);
                  app.notify('فایل پشتیبان دانلود شد');
                }}
              >
                خروجی گرفتن (JSON)
              </button>
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                آوردن از فایل
              </button>
              <button type="button" className="btn" onClick={() => setConfirm('sample')}>
                بارگذاری داده نمونه
              </button>
              {(app.activities.length > 0 || app.data.planet.totalXp > 0) && (
                <button type="button" className="btn btn-danger" onClick={() => setConfirm('reset')}>
                  پاک کردن همه داده‌ها
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={onFile}
            />
          </div>
        </section>
      )}

      <Sheet
        open={confirm !== null}
        title={
          confirm === 'sample'
            ? 'بارگذاری داده نمونه؟'
            : confirm === 'clearSample'
              ? 'پاک کردن داده نمونه؟'
              : 'پاک کردن همه داده‌ها؟'
        }
        onClose={() => setConfirm(null)}
        footer={
          <div className="row">
            <button
              type="button"
              className={confirm === 'reset' || confirm === 'clearSample' ? 'btn btn-danger-solid' : 'btn btn-primary'}
              onClick={() => {
                if (confirm === 'sample') {
                  app.loadSample();
                  app.notify('داده نمونه بارگذاری شد');
                } else if (confirm === 'clearSample') {
                  app.clearSample();
                  app.notify('داده نمونه پاک شد');
                } else if (confirm === 'reset') {
                  app.resetAll();
                  app.notify('همه داده‌ها پاک شد');
                }
                setConfirm(null);
              }}
            >
              {confirm === 'sample' ? 'بارگذاری کن' : 'پاک کن'}
            </button>
            <button type="button" className="btn" onClick={() => setConfirm(null)}>
              لغو
            </button>
          </div>
        }
      >
        <p className="sheet-text">
          {confirm === 'sample'
            ? 'داده‌های نمونه جای داده‌های فعلی را می‌گیرند. اگر دادهٔ خودت را داری، اول خروجی بگیر.'
            : confirm === 'clearSample'
              ? 'فعالیت‌ها و پیشرفت داده نمونه پاک می‌شوند و سیاره به حالت اول برمی‌گردد.'
              : 'همهٔ فعالیت‌ها، XP، منابع و تاریخچهٔ سیاره برای همیشه پاک می‌شوند. این کار برگشت‌پذیر نیست.'}
        </p>
      </Sheet>

      <Sheet
        open={pendingImport !== null}
        title="آوردن داده از فایل؟"
        onClose={() => setPendingImport(null)}
        footer={
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (pendingImport) {
                  app.replaceAll(pendingImport);
                  app.notify('داده‌ها از فایل آمد');
                }
                setPendingImport(null);
              }}
            >
              جایگزین کن
            </button>
            <button type="button" className="btn" onClick={() => setPendingImport(null)}>
              لغو
            </button>
          </div>
        }
      >
        {pendingImport && (
          <p className="sheet-text">
            {faNum(pendingImport.activities.length)} فعالیت و {faNum(pendingImport.planet.totalXp)} XP از
            فایل خوانده شد. جای داده‌های فعلی را می‌گیرد.
          </p>
        )}
      </Sheet>
    </div>
  );
}
