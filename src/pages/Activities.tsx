import { useMemo, useState } from 'react';
import type { Activity } from '../types';
import { useApp } from '../state';
import { categoryOf } from '../lib/game';
import { faNum, faShort, relativeDay, timeRangeText, todayKey } from '../lib/date';
import CompanionSearch from '../components/CompanionSearch';
import ActivityForm from '../components/ActivityForm';
import { ConfirmModal, PageHeader, RewardPills } from '../components/Common';

export default function Activities() {
  const app = useApp();
  const [filter, setFilter] = useState<string>('all');
  const [status, setStatus] = useState<'all' | 'done' | 'pending'>('all');
  const [editing, setEditing] = useState<Activity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  const list = useMemo(() => {
    return [...app.data.activities]
      .filter((a) => (filter === 'all' ? true : a.category === filter))
      .filter((a) => (status === 'all' ? true : status === 'done' ? a.completed : !a.completed))
      .sort((a, b) => (b.date + (b.startTime ?? '99:99')).localeCompare(a.date + (a.startTime ?? '99:99')));
  }, [app.data.activities, filter, status]);

  const groups = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const a of list) {
      const arr = map.get(a.date) ?? [];
      arr.push(a);
      map.set(a.date, arr);
    }
    return [...map.entries()];
  }, [list]);

  return (
    <div className="page">
      <PageHeader
        title="فعالیت‌ها"
        sub={`${faNum(app.data.activities.length)} فعالیت ثبت‌شده`}
        action={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + ثبت
          </button>
        }
      />

      <CompanionSearch />

      <div className="scroll-x" aria-label="فیلتر دسته">
        <button type="button" className={filter === 'all' ? 'chip active' : 'chip'} onClick={() => setFilter('all')}>
          همه
        </button>
        {app.categories.map((c) => (
          <button key={c.id} type="button" className={filter === c.id ? 'chip active' : 'chip'} onClick={() => setFilter(c.id)}>
            <span>{c.icon}</span>
            {c.name}
          </button>
        ))}
      </div>

      <div className="segmented" role="tablist" aria-label="وضعیت">
        {(
          [
            ['all', 'همه'],
            ['done', 'انجام‌شده'],
            ['pending', 'ناتمام'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={status === id} className={status === id ? 'seg active' : 'seg'} onClick={() => setStatus(id)}>
            {label}
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <div className="empty">
          {app.data.activities.length === 0 ? 'هنوز فعالیتی ثبت نکرده‌ای. دکمهٔ «+ ثبت» را بزن یا از همراه هوشمند کمک بگیر.' : 'با این فیلترها فعالیتی پیدا نشد.'}
        </div>
      )}

      {groups.map(([date, acts]) => {
        const xp = acts.filter((a) => a.completed).reduce((s, a) => s + a.xp, 0);
        return (
          <section key={date}>
            <div className="day-group-head">
              <span>
                {relativeDay(date)} · {faShort(date)}
              </span>
              <span className="dim">{faNum(xp)} XP</span>
            </div>
            <div className="act-list">
              {acts.map((a) => {
                const cat = categoryOf(app.data, a.category);
                return (
                  <article key={a.id} className={a.completed ? 'act-card' : 'act-card pending'}>
                    <span className="act-icon" style={{ color: cat.color }}>{cat.icon}</span>
                    <div className="act-main">
                      <p className="act-title">{a.title}</p>
                      <div className="act-meta">
                        <span>{cat.name}</span>
                        <span>{a.date === todayKey() ? 'امروز' : faShort(a.date)}</span>
                        {a.timeMode === 'manual' && a.startTime && a.endTime ? (
                          <span className="ltr">{timeRangeText(a.startTime, a.endTime)}</span>
                        ) : a.minutes > 0 ? (
                          <span>{faNum(a.minutes)} دقیقه</span>
                        ) : (
                          <span>بدون زمان</span>
                        )}
                        {!a.completed && <span className="badge badge-warn">ناتمام</span>}
                      </div>
                      {a.note && <p className="tiny muted" style={{ marginTop: 4 }}>{a.note}</p>}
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
          </section>
        );
      })}

      <ActivityForm
        open={formOpen}
        editing={editing}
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
