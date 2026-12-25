import { useState } from 'react';
import type { Story } from '../types';
import { useApp } from '../state';
import { faNum, faShort, todayKey } from '../lib/date';
import { ConfirmModal, PageHeader } from '../components/Common';

export default function Stories({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const [editing, setEditing] = useState<Story | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(todayKey());
  const [deleting, setDeleting] = useState<Story | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const startNew = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setDate(todayKey());
    setOpen(true);
  };

  const startEdit = (s: Story) => {
    setEditing(s);
    setTitle(s.title);
    setBody(s.body);
    setDate(s.date);
    setOpen(true);
  };

  const save = () => {
    if (!title.trim() && !body.trim()) {
      app.notify('عنوان یا متن روایت را بنویس.');
      return;
    }
    app.saveStory({ id: editing?.id, title, body, date });
    setOpen(false);
    setEditing(null);
    app.notify(editing ? 'روایت ویرایش شد.' : 'روایت ذخیره شد.');
  };

  return (
    <div className="page">
      <PageHeader
        title="روایت‌های من"
        sub="داستان‌ها و تجربه‌های زندگی؛ جدا از امتیازها"
        onBack={onBack}
        action={
          <button type="button" className="btn btn-primary btn-sm" onClick={startNew}>
            + تازه
          </button>
        }
      />

      {open && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="strong small">{editing ? 'ویرایش روایت' : 'روایت تازه'}</p>
          <div className="two-col">
            <div className="field">
              <label className="field-label" htmlFor="st-title">عنوان</label>
              <input id="st-title" className="input" value={title} maxLength={100} placeholder="عنوان روایت" onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="st-date">تاریخ</label>
              <input id="st-date" type="date" className="input ltr" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="st-body">متن</label>
            <textarea id="st-body" className="textarea" style={{ minHeight: 130 }} value={body} maxLength={8000} placeholder="تجربه‌ات را بنویس…" onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm grow" onClick={save}>
              ذخیره
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              انصراف
            </button>
          </div>
        </section>
      )}

      {app.data.stories.length === 0 && !open && (
        <div className="empty">هنوز روایتی نداری. اولین تجربه‌ات را بنویس.</div>
      )}

      {app.data.stories.map((s) => {
        const isOpen = expanded === s.id;
        return (
          <article key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <button
                type="button"
                style={{ background: 'none', border: 0, padding: 0, textAlign: 'right', color: 'inherit', flex: 1 }}
                onClick={() => setExpanded(isOpen ? null : s.id)}
              >
                <span className="strong" style={{ fontSize: 14.5 }}>{s.title}</span>
                <span className="tiny dim" style={{ display: 'block' }}>{faShort(s.date)}</span>
              </button>
              <div className="row" style={{ gap: 5 }}>
                <button type="button" className="mini-btn" aria-label="ویرایش روایت" onClick={() => startEdit(s)}>
                  ✎
                </button>
                <button type="button" className="mini-btn" aria-label="حذف روایت" onClick={() => setDeleting(s)}>
                  🗑
                </button>
              </div>
            </div>
            {s.body && (
              <p className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.95 }}>
                {isOpen || s.body.length <= 170 ? s.body : `${s.body.slice(0, 170)}…`}
              </p>
            )}
            {s.body.length > 170 && (
              <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setExpanded(isOpen ? null : s.id)}>
                {isOpen ? 'کمتر' : 'ادامه'}
              </button>
            )}
          </article>
        );
      })}

      {app.data.stories.length > 0 && <p className="tiny dim center">{faNum(app.data.stories.length)} روایت</p>}

      <ConfirmModal
        open={deleting !== null}
        title="حذف روایت"
        text={deleting ? `روایت «${deleting.title}» حذف شود؟` : ''}
        confirmLabel="حذف کن"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) app.deleteStory(deleting.id);
          setDeleting(null);
          app.notify('روایت حذف شد.');
        }}
      />
    </div>
  );
}
