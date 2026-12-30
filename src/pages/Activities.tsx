import { useEffect, useMemo, useState } from 'react';
import type { Activity } from '../types';
import { useApp } from '../state';
import { catName, categoryOf } from '../lib/game';
import { addDays, num, relativeDay, shortDate, timeRangeText, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import CompanionSearch from '../components/CompanionSearch';
import ActivityForm from '../components/ActivityForm';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';
import { ConfirmModal, PageHeader, RewardPills } from '../components/Common';

interface ActivitiesProps { formRequest?: number; formDate?: string; requestedEdit?: Activity | null; }

export default function Activities({ formRequest = 0, formDate, requestedEdit = null }: ActivitiesProps) {
  const app = useApp();
  const { t, lang } = useT();
  const [filter, setFilter] = useState<string>('all');
  const [status, setStatus] = useState<'all' | 'done' | 'pending'>('all');
  const [editing, setEditing] = useState<Activity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  useEffect(() => {
    if (formRequest > 0) { setEditing(requestedEdit); setFormOpen(true); }
  }, [formRequest, requestedEdit]);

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
        title={t('act.title')}
        action={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {t('home.add')}
          </button>
        }
      />

      <ActivityForm open={formOpen} inline editing={editing} defaultDate={formDate} onClose={() => { setFormOpen(false); setEditing(null); }} />
      <CompanionSearch />

      <div className="scroll-x" aria-label={t('act.filterAria')}>
        <button type="button" className={filter === 'all' ? 'chip active' : 'chip'} onClick={() => setFilter('all')}>
          {t('c.all')}
        </button>
        {app.categories.map((c) => (
          <button key={c.id} type="button" className={filter === c.id ? 'chip active' : 'chip'} onClick={() => setFilter(c.id)}>
            <CategoryIcon categoryId={c.id} color={c.color} size={15} />
            {catName(c, lang)}
          </button>
        ))}
      </div>

      <div className="segmented" role="tablist" aria-label={t('act.statusAria')}>
        {(
          [
            ['all', 'c.all'],
            ['done', 'c.done'],
            ['pending', 'c.pending'],
          ] as const
        ).map(([id, labelKey]) => (
          <button key={id} type="button" role="tab" aria-selected={status === id} className={status === id ? 'seg active' : 'seg'} onClick={() => setStatus(id)}>
            {t(labelKey)}
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <div className="empty">{app.data.activities.length === 0 ? t('act.emptyNone') : t('act.emptyFilter')}</div>
      )}

      {groups.map(([date, acts]) => {
        const xp = acts.filter((a) => a.completed).reduce((s, a) => s + a.xp, 0);
        return (
          <section key={date}>
            <div className="day-group-head">
              <span>
                {relativeDay(date, lang)} · {shortDate(date, lang)}
              </span>
              <span className="dim">{num(xp, lang)} XP</span>
            </div>
            <div className="act-list">
              {acts.map((a) => {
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
                        <span>{a.date === todayKey() ? t('c.today') : shortDate(a.date, lang)}</span>
                        {a.timeMode === 'manual' && a.startTime && a.endTime ? (
                          <span className="ltr">{timeRangeText(a.startTime, a.endTime, lang)}{a.endTime <= a.startTime ? ` · ${lang === 'fa' ? 'پایان' : 'ends'} ${shortDate(addDays(a.date, 1), lang)}` : ''}</span>
                        ) : a.minutes > 0 ? (
                          <span>{t('c.min', { n: num(a.minutes, lang) })}</span>
                        ) : (
                          <span>{t('c.noTime')}</span>
                        )}
                        {!a.completed && <span className="badge badge-warn">{t('c.pending')}</span>}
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
          </section>
        );
      })}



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
