import { useState } from 'react';
import { useApp } from '../state';
import { faNum, faShort, todayKey } from '../lib/date';
import { ConfirmModal, PageHeader } from '../components/Common';

const MOODS = ['آرام', 'شاد', 'بی‌قرار', 'خسته', 'امیدوار', 'ممنون'];

export default function Inner({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<string>('');
  const [date, setDate] = useState(todayKey());
  const [deleting, setDeleting] = useState<string | null>(null);

  const save = () => {
    if (!body.trim() && !title.trim()) {
      app.notify('چیزی بنویس تا ذخیره شود.');
      return;
    }
    app.addInnerNote({ title: title || 'بی‌عنوان', body, mood: mood || undefined, date });
    setTitle('');
    setBody('');
    setMood('');
    app.notify('یادداشت خصوصی ذخیره شد.');
  };

  return (
    <div className="page">
      <PageHeader title="جهان درون" sub="فضای خصوصی تو، جدا از امتیاز و منابع" onBack={onBack} />

      <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="tiny muted">نوشتن یادداشت خصوصی هیچ XP یا منبعی نمی‌دهد و فقط برای خودت می‌ماند.</p>
        <div className="two-col">
          <div className="field">
            <label className="field-label" htmlFor="in-title">عنوان</label>
            <input id="in-title" className="input" value={title} maxLength={80} placeholder="مثلاً یک لحظهٔ مهم" onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="in-date">تاریخ</label>
            <input id="in-date" type="date" className="input ltr" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <span className="field-label">حال و هوا (اختیاری)</span>
          <div className="chip-row">
            {MOODS.map((m) => (
              <button key={m} type="button" className={mood === m ? 'chip active' : 'chip'} onClick={() => setMood(mood === m ? '' : m)}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="in-body">متن</label>
          <textarea id="in-body" className="textarea" value={body} maxLength={4000} placeholder="افکار، احساس‌ها، تجربه‌ها…" onChange={(e) => setBody(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={save}>
          ذخیرهٔ یادداشت
        </button>
      </section>

      {app.data.innerNotes.length === 0 ? (
        <div className="empty">هنوز یادداشت خصوصی نداری. هرچه دوست داری اینجا بنویس.</div>
      ) : (
        app.data.innerNotes.map((n) => (
          <article key={n.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <div>
                <p className="strong" style={{ fontSize: 14 }}>{n.title}</p>
                <p className="tiny dim">
                  {faShort(n.date)}
                  {n.mood ? ` · حال: ${n.mood}` : ''}
                </p>
              </div>
              <button type="button" className="mini-btn" aria-label="حذف یادداشت" onClick={() => setDeleting(n.id)}>
                🗑
              </button>
            </div>
            {n.body && <p className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.95 }}>{n.body}</p>}
          </article>
        ))
      )}

      <p className="tiny dim center">{faNum(app.data.innerNotes.length)} یادداشت خصوصی</p>

      <ConfirmModal
        open={deleting !== null}
        title="حذف یادداشت"
        text="این یادداشت خصوصی برای همیشه حذف شود؟"
        confirmLabel="حذف کن"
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
