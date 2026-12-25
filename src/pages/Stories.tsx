import { useState } from 'react';
import type { Story } from '../types';
import { useApp } from '../state';
import { num, shortDate, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import { ConfirmModal, PageHeader } from '../components/Common';
import Icon from '../components/Icon';

function parseTags(text: string): string[] {
  return text
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 8);
}

export default function Stories({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [editing, setEditing] = useState<Story | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(todayKey());
  const [tagsText, setTagsText] = useState('');
  const [deleting, setDeleting] = useState<Story | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const startNew = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setDate(todayKey());
    setTagsText('');
    setOpen(true);
  };

  const startEdit = (s: Story) => {
    setEditing(s);
    setTitle(s.title);
    setBody(s.body);
    setDate(s.date);
    setTagsText((s.tags ?? []).join('، '));
    setOpen(true);
  };

  const save = () => {
    if (!title.trim() && !body.trim()) {
      app.notify(t('st.needText'));
      return;
    }
    app.saveStory({ id: editing?.id, title, body, date, tags: parseTags(tagsText) });
    setOpen(false);
    setEditing(null);
    app.notify(editing ? t('st.updated') : t('st.saved'));
  };

  return (
    <div className="page">
      <PageHeader
        title={t('st.title')}
        sub={t('st.sub')}
        onBack={onBack}
        action={
          <button type="button" className="btn btn-primary btn-sm" onClick={startNew}>
            {t('st.new')}
          </button>
        }
      />

      {open && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="strong small">{editing ? t('st.editTitle') : t('st.newTitle')}</p>
          <div className="two-col">
            <div className="field">
              <label className="field-label" htmlFor="st-title">{t('st.fieldTitle')}</label>
              <input id="st-title" className="input" value={title} maxLength={100} placeholder={t('st.titlePlaceholder')} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="st-date">{t('st.fieldDate')}</label>
              <input id="st-date" type="date" className="input ltr" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="st-body">{t('st.body')}</label>
            <textarea id="st-body" className="textarea" style={{ minHeight: 130 }} value={body} maxLength={8000} placeholder={t('st.bodyPlaceholder')} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="st-tags">{t('st.tags')}</label>
            <input id="st-tags" className="input" value={tagsText} maxLength={200} placeholder={t('st.tagsPlaceholder')} onChange={(e) => setTagsText(e.target.value)} />
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm grow" onClick={save}>
              {t('c.save')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              {t('c.cancel')}
            </button>
          </div>
        </section>
      )}

      {app.data.stories.length === 0 && !open && <div className="empty">{t('st.empty')}</div>}

      {app.data.stories.map((s) => {
        const isOpen = expanded === s.id;
        return (
          <article key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <button
                type="button"
                style={{ background: 'none', border: 0, padding: 0, textAlign: 'start', color: 'inherit', flex: 1 }}
                onClick={() => setExpanded(isOpen ? null : s.id)}
              >
                <span className="strong" style={{ fontSize: 14.5 }}>{s.title}</span>
                <span className="tiny dim" style={{ display: 'block' }}>{shortDate(s.date, lang)}</span>
              </button>
              <div className="row" style={{ gap: 5 }}>
                <button type="button" className="mini-btn" aria-label={t('st.editAria')} onClick={() => startEdit(s)}>
                  <Icon name="edit" size={15} />
                </button>
                <button type="button" className="mini-btn" aria-label={t('st.deleteAria')} onClick={() => setDeleting(s)}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </div>
            {s.body && (
              <p className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.95 }}>
                {isOpen || s.body.length <= 170 ? s.body : `${s.body.slice(0, 170)}…`}
              </p>
            )}
            {s.tags && s.tags.length > 0 && (
              <div className="chip-row">
                {s.tags.map((tag) => (
                  <span key={tag} className="pill pill-tag">
                    <Icon name="tag" size={11} />
                    {tag}
                  </span>
                ))}
              </div>
            )}
            {s.body.length > 170 && (
              <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setExpanded(isOpen ? null : s.id)}>
                {isOpen ? t('c.less') : t('c.continue')}
              </button>
            )}
          </article>
        );
      })}

      {app.data.stories.length > 0 && <p className="tiny dim center">{t('st.count', { n: num(app.data.stories.length, lang) })}</p>}

      <ConfirmModal
        open={deleting !== null}
        title={t('st.deleteTitle')}
        text={deleting ? t('st.deleteText', { title: deleting.title }) : ''}
        confirmLabel={t('c.delete')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) app.deleteStory(deleting.id);
          setDeleting(null);
          app.notify(t('st.deleted'));
        }}
      />
    </div>
  );
}
