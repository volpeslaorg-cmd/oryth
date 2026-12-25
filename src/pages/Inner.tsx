import { useState } from 'react';
import { useApp } from '../state';
import { num, shortDate, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import { isTKey, type TKey } from '../lib/i18n';
import { ConfirmModal, PageHeader } from '../components/Common';
import Icon from '../components/Icon';

const MOOD_KEYS: TKey[] = ['mood.calm', 'mood.happy', 'mood.restless', 'mood.tired', 'mood.hopeful', 'mood.grateful'];

function moodLabel(mood: string, t: (key: TKey) => string): string {
  const key = `mood.${mood}`;
  return isTKey(key) ? t(key) : mood;
}

export default function Inner({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<string>('');
  const [date, setDate] = useState(todayKey());
  const [deleting, setDeleting] = useState<string | null>(null);

  const save = () => {
    if (!body.trim() && !title.trim()) {
      app.notify(t('inner.needText'));
      return;
    }
    app.addInnerNote({ title: title || t('c.untitled'), body, mood: mood || undefined, date });
    setTitle('');
    setBody('');
    setMood('');
    app.notify(t('inner.saved'));
  };

  return (
    <div className="page">
      <PageHeader title={t('inner.title')} sub={t('inner.sub')} onBack={onBack} />

      <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="tiny muted">{t('inner.hint')}</p>
        <div className="two-col">
          <div className="field">
            <label className="field-label" htmlFor="in-title">{t('inner.fieldTitle')}</label>
            <input id="in-title" className="input" value={title} maxLength={80} placeholder={t('inner.titlePlaceholder')} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="in-date">{t('inner.fieldDate')}</label>
            <input id="in-date" type="date" className="input ltr" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <span className="field-label">{t('inner.mood')}</span>
          <div className="chip-row">
            {MOOD_KEYS.map((key) => {
              const id = key.split('.')[1];
              return (
                <button key={key} type="button" className={mood === id ? 'chip active' : 'chip'} onClick={() => setMood(mood === id ? '' : id)}>
                  {t(key)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="in-body">{t('inner.body')}</label>
          <textarea id="in-body" className="textarea" value={body} maxLength={4000} placeholder={t('inner.bodyPlaceholder')} onChange={(e) => setBody(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={save}>
          {t('inner.save')}
        </button>
      </section>

      {app.data.innerNotes.length === 0 ? (
        <div className="empty">{t('inner.empty')}</div>
      ) : (
        app.data.innerNotes.map((n) => (
          <article key={n.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <div>
                <p className="strong" style={{ fontSize: 14 }}>{n.title}</p>
                <p className="tiny dim">
                  {shortDate(n.date, lang)}
                  {n.mood ? ` ${t('inner.moodLabel', { mood: moodLabel(n.mood, t) })}` : ''}
                </p>
              </div>
              <button type="button" className="mini-btn" aria-label={t('inner.deleteAria')} onClick={() => setDeleting(n.id)}>
                <Icon name="trash" size={15} />
              </button>
            </div>
            {n.body && <p className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.95 }}>{n.body}</p>}
          </article>
        ))
      )}

      <p className="tiny dim center">{t('inner.count', { n: num(app.data.innerNotes.length, lang) })}</p>

      <ConfirmModal
        open={deleting !== null}
        title={t('inner.deleteTitle')}
        text={t('inner.deleteText')}
        confirmLabel={t('c.delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) app.deleteInnerNote(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}
