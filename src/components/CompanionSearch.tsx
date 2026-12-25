import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { ActivityDraft } from '../lib/ai';
import { parseActivityText } from '../lib/ai';
import { catName, categoryOf } from '../lib/game';
import { num } from '../lib/date';
import { scoreActivity } from '../lib/scoring';
import { useT } from '../lib/useT';
import { RewardPills } from './Common';
import CategoryIcon from './CategoryIcon';
import Icon from './Icon';

/** ثبت سریع فعالیت با کمک همراه: متن آزاد → پیش‌نویس → تأیید کاربر */
export default function CompanionSearch() {
  const app = useApp();
  const { t, lang } = useT();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<ActivityDraft | null>(null);

  const preview = useMemo(() => {
    if (!draft) return null;
    const cat = categoryOf(app.data, draft.category);
    return scoreActivity({ minutes: draft.minutes, importance: draft.importance, completed: true, weights: cat.weights });
  }, [app.data, draft]);

  const analyze = () => {
    if (!text.trim()) {
      app.notify(t('cs.needText'));
      return;
    }
    setDraft(parseActivityText(text, app.data));
  };

  const confirm = () => {
    if (!draft) return;
    app.addActivity({ ...draft, aiAssisted: true });
    app.notify(t('cs.saved', { xp: num(preview?.xp ?? 0, lang) }));
    setDraft(null);
    setText('');
  };

  const draftCat = draft ? categoryOf(app.data, draft.category) : null;

  return (
    <section className="card card-tight" aria-label={t('cs.aria')}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="ai-avatar" aria-hidden="true" style={{ width: 32, height: 32 }}>
          <Icon name="sparkles" size={16} color="#dff3ff" />
        </span>
        <div className="grow">
          <p className="strong" style={{ fontSize: 13.5 }}>{t('cs.title')}</p>
          <p className="tiny muted">{t('cs.hint')}</p>
        </div>
      </div>
      <div className="row" style={{ marginTop: 9, alignItems: 'stretch' }}>
        <input
          className="input grow"
          value={text}
          placeholder={t('cs.placeholder')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') analyze();
          }}
        />
        <button type="button" className="btn btn-sm btn-primary" onClick={analyze}>
          {t('cs.analyze')}
        </button>
      </div>

      {draft && preview && draftCat && (
        <div className="card" style={{ marginTop: 10, padding: 12, gap: 8 }}>
          <div className="row between">
            <span className="strong" style={{ fontSize: 13.5 }}>{draft.title}</span>
            <span className="badge">{t('c.preview')}</span>
          </div>
          <div className="act-meta">
            <span className="row" style={{ gap: 5 }}>
              <CategoryIcon categoryId={draftCat.id} color={draftCat.color} size={15} />
              {catName(draftCat, lang)}
            </span>
            <span>{draft.minutes > 0 ? t('c.min', { n: num(draft.minutes, lang) }) : t('c.noTime')}</span>
            <span>{draft.startTime ? t('cs.timeFrom', { start: draft.startTime, end: draft.endTime ?? '' }) : ''}</span>
          </div>
          <div className="act-rewards">
            <RewardPills xp={preview.xp} resources={preview.resources} />
          </div>
          <div className="row">
            <button type="button" className="btn btn-sm btn-primary grow" onClick={confirm}>
              {t('cs.confirm')}
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft(null)}>
              {t('cs.discard')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
