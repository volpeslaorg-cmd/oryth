import { useState } from 'react';
import type { MemoryKind } from '../types';
import { useApp } from '../state';
import { num, shortDate } from '../lib/date';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import { ConfirmModal, PageHeader } from '../components/Common';
import Icon from '../components/Icon';

const KINDS: { id: MemoryKind; key: TKey }[] = [
  { id: 'fact', key: 'mem.kind.fact' },
  { id: 'goal', key: 'mem.kind.goal' },
  { id: 'preference', key: 'mem.kind.preference' },
  { id: 'pattern', key: 'mem.kind.pattern' },
];

export default function MemoryPage({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<MemoryKind>('fact');
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editKind, setEditKind] = useState<MemoryKind>('fact');
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="page">
      <PageHeader title={t('mem.title')} sub={t('mem.sub')} onBack={onBack} />

      <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>{t('mem.hint')}</p>
        <div className="field">
          <label className="field-label" htmlFor="mem-text">{t('mem.new')}</label>
          <input id="mem-text" className="input" value={text} maxLength={300} placeholder={t('mem.placeholder')} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="chip-row">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className={kind === k.id ? 'chip active' : 'chip'} onClick={() => setKind(k.id)}>
              {t(k.key)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            if (!text.trim()) {
              app.notify(lang === 'fa' ? 'متن حافظه نمی‌تواند خالی باشد.' : 'Memory text cannot be empty.');
              return;
            }
            app.addMemory(text, kind);
            setText('');
            app.notify(t('mem.saved'));
          }}
        >
          {t('mem.save')}
        </button>
      </section>

      <div className="row between">
        <span className="strong small">{t('mem.count', { n: num(app.data.memories.length, lang) })}</span>
        {app.data.memories.length > 0 && (
          <button type="button" className="link-btn" onClick={() => setConfirmClear(true)}>
            {t('mem.clearAll')}
          </button>
        )}
      </div>

      {app.data.memories.length === 0 && <div className="empty">{t('mem.empty')}</div>}

      {app.data.memories.map((m) => (
        <article key={m.id} className="mem-card">
          {editId === m.id ? (
            <>
              <textarea
                className="textarea"
                style={{ minHeight: 62 }}
                value={editText}
                maxLength={300}
                onChange={(e) => setEditText(e.target.value)}
              />
              <div className="row wrap">
                <select className="select grow" value={editKind} onChange={(e) => setEditKind(e.target.value as MemoryKind)}>
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>{t(k.key)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (!editText.trim()) {
                      app.notify(lang === 'fa' ? 'متن حافظه نمی‌تواند خالی باشد.' : 'Memory text cannot be empty.');
                      return;
                    }
                    app.updateMemory(m.id, editText, editKind);
                    setEditId(null);
                    app.notify(t('mem.saved'));
                  }}
                >
                  {t('c.save')}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditId(null)}>
                  {t('c.cancel')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="small" style={{ lineHeight: 1.85 }}>{m.text}</p>
              <div className="row between">
                <span className="tiny dim">
                  {KINDS.find((k) => k.id === m.kind) ? t(KINDS.find((k) => k.id === m.kind)!.key) : t('mem.kindDefault')} · {shortDate(m.createdAt.slice(0, 10), lang)}
                </span>
                <div className="row" style={{ gap: 5 }}>
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label={t('mem.editAria')}
                    onClick={() => {
                      setEditId(m.id);
                      setEditText(m.text);
                      setEditKind(m.kind);
                    }}
                  >
                    <Icon name="edit" size={15} />
                  </button>
                  <button type="button" className="mini-btn" aria-label={t('mem.deleteAria')} onClick={() => app.deleteMemory(m.id)}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </article>
      ))}

      <ConfirmModal
        open={confirmClear}
        title={t('mem.clearTitle')}
        text={t('mem.clearText')}
        confirmLabel={t('mem.clearBtn')}
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          app.clearMemories();
          setConfirmClear(false);
          app.notify(t('mem.cleared'));
        }}
      />
    </div>
  );
}
