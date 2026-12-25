import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { ActivityDraft } from '../lib/ai';
import { parseActivityText } from '../lib/ai';
import { categoryOf } from '../lib/game';
import { faNum } from '../lib/date';
import { scoreActivity } from '../lib/scoring';
import { RewardPills } from './Common';

/** ثبت سریع فعالیت با کمک همراه: متن آزاد → پیش‌نویس → تأیید کاربر */
export default function CompanionSearch() {
  const app = useApp();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<ActivityDraft | null>(null);

  const preview = useMemo(() => {
    if (!draft) return null;
    const cat = categoryOf(app.data, draft.category);
    return scoreActivity({ minutes: draft.minutes, importance: draft.importance, completed: true, weights: cat.weights });
  }, [app.data, draft]);

  const analyze = () => {
    if (!text.trim()) {
      app.notify('اول بنویس چه کاری انجام دادی.');
      return;
    }
    setDraft(parseActivityText(text, app.data));
  };

  const confirm = () => {
    if (!draft) return;
    app.addActivity({ ...draft, aiAssisted: true });
    app.notify(`ثبت شد! +${faNum(preview?.xp ?? 0)} XP`);
    setDraft(null);
    setText('');
  };

  return (
    <section className="card card-tight" aria-label="ثبت با همراه">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="ai-avatar" aria-hidden="true" style={{ width: 32, height: 32, fontSize: 15 }}>✦</span>
        <div className="grow">
          <p className="strong" style={{ fontSize: 13.5 }}>ثبت با همراه</p>
          <p className="tiny muted">بنویس چه کردی؛ دسته و زمان را تشخیص می‌دهد. پاداش را موتور امتیازدهی حساب می‌کند.</p>
        </div>
      </div>
      <div className="row" style={{ marginTop: 9, alignItems: 'stretch' }}>
        <input
          className="input grow"
          value={text}
          placeholder="مثال: ۴۰ دقیقه پیاده‌روی کردم"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') analyze();
          }}
        />
        <button type="button" className="btn btn-sm btn-primary" onClick={analyze}>
          تحلیل
        </button>
      </div>

      {draft && preview && (
        <div className="card" style={{ marginTop: 10, padding: 12, gap: 8 }}>
          <div className="row between">
            <span className="strong" style={{ fontSize: 13.5 }}>{draft.title}</span>
            <span className="badge">پیش‌نویس</span>
          </div>
          <div className="act-meta">
            <span>{categoryOf(app.data, draft.category).icon} {categoryOf(app.data, draft.category).name}</span>
            <span>{draft.minutes > 0 ? `${faNum(draft.minutes)} دقیقه` : 'بدون زمان'}</span>
            <span>{draft.startTime ? `از ${draft.startTime}${draft.endTime ? ` تا ${draft.endTime}` : ''}` : ''}</span>
          </div>
          <div className="act-rewards">
            <RewardPills xp={preview.xp} resources={preview.resources} />
          </div>
          <div className="row">
            <button type="button" className="btn btn-sm btn-primary grow" onClick={confirm}>
              تأیید و ثبت
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft(null)}>
              دور بریز
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
