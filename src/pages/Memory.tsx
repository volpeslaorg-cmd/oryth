import { useState } from 'react';
import type { MemoryKind } from '../types';
import { useApp } from '../state';
import { faNum, faShort } from '../lib/date';
import { ConfirmModal, PageHeader } from '../components/Common';

const KINDS: { id: MemoryKind; label: string }[] = [
  { id: 'fact', label: 'دربارهٔ من' },
  { id: 'goal', label: 'هدف' },
  { id: 'preference', label: 'ترجیح' },
  { id: 'pattern', label: 'الگو' },
];

export default function MemoryPage({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<MemoryKind>('fact');
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editKind, setEditKind] = useState<MemoryKind>('fact');
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="page">
      <PageHeader title="حافظهٔ همراه" sub="کنترل کامل با توست" onBack={onBack} />

      <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>
          همراه هوشمند فقط از این خاطره‌ها و داده‌های خود برنامه استفاده می‌کند. هر خاطره را می‌توانی ویرایش یا حذف کنی و همه را پاک کنی. خاطره‌ها به فعالیت‌ها پاداشی نمی‌دهند.
        </p>
        <div className="field">
          <label className="field-label" htmlFor="mem-text">خاطرهٔ تازه</label>
          <input id="mem-text" className="input" value={text} maxLength={300} placeholder="مثلاً: صبح‌ها بهتر مطالعه می‌کنم" onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="chip-row">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className={kind === k.id ? 'chip active' : 'chip'} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            if (!text.trim()) return;
            app.addMemory(text, kind);
            setText('');
            app.notify('خاطره ذخیره شد.');
          }}
        >
          ذخیرهٔ خاطره
        </button>
      </section>

      <div className="row between">
        <span className="strong small">{faNum(app.data.memories.length)} خاطره ذخیره‌شده</span>
        {app.data.memories.length > 0 && (
          <button type="button" className="link-btn" onClick={() => setConfirmClear(true)}>
            پاک کردن همه
          </button>
        )}
      </div>

      {app.data.memories.length === 0 && <div className="empty">هنوز خاطره‌ای ذخیره نشده است.</div>}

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
                    <option key={k.id} value={k.id}>{k.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (editText.trim()) app.updateMemory(m.id, editText, editKind);
                    setEditId(null);
                  }}
                >
                  ذخیره
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditId(null)}>
                  انصراف
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="small" style={{ lineHeight: 1.85 }}>{m.text}</p>
              <div className="row between">
                <span className="tiny dim">
                  {KINDS.find((k) => k.id === m.kind)?.label ?? 'خاطره'} · {faShort(m.createdAt.slice(0, 10))}
                </span>
                <div className="row" style={{ gap: 5 }}>
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label="ویرایش خاطره"
                    onClick={() => {
                      setEditId(m.id);
                      setEditText(m.text);
                      setEditKind(m.kind);
                    }}
                  >
                    ✎
                  </button>
                  <button type="button" className="mini-btn" aria-label="حذف خاطره" onClick={() => app.deleteMemory(m.id)}>
                    🗑
                  </button>
                </div>
              </div>
            </>
          )}
        </article>
      ))}

      <ConfirmModal
        open={confirmClear}
        title="پاک کردن همهٔ خاطره‌ها"
        text="همهٔ خاطره‌های ذخیره‌شده حذف می‌شوند. این کار برگشت‌پذیر نیست."
        confirmLabel="همه را پاک کن"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          app.clearMemories();
          setConfirmClear(false);
          app.notify('همهٔ خاطره‌ها پاک شد.');
        }}
      />
    </div>
  );
}
