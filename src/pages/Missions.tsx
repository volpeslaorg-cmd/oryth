import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { Page } from '../routes';
import {
  categoryOf,
  dailyMissions,
  personalMissions,
  planetaryMissions,
  type Mission,
} from '../lib/game';
import { faNum, faShort, todayKey } from '../lib/date';
import { PageHeader, RewardPills } from '../components/Common';

type Tab = 'daily' | 'personal' | 'planetary';

function MissionCard({ m, onClaim }: { m: Mission; onClaim: () => void }) {
  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
  const res = {
    knowledge: m.reward.resources.knowledge ?? 0,
    life: m.reward.resources.life ?? 0,
    energy: m.reward.resources.energy ?? 0,
    matter: m.reward.resources.matter ?? 0,
  };
  return (
    <article className={m.claimed ? 'card card-tight' : m.done ? 'card card-tight card-glow' : 'card card-tight'}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <p className="strong" style={{ fontSize: 13.5 }}>
            {m.icon} {m.title}
          </p>
          <p className="tiny muted" style={{ marginTop: 3 }}>{m.description}</p>
        </div>
        {m.claimed ? <span className="badge">دریافت شد</span> : m.done ? <span className="badge">آماده</span> : null}
      </div>
      <div className="row between" style={{ marginTop: 9 }}>
        <div className="bar grow">
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="tiny muted">
          {faNum(m.progress)} / {faNum(m.target)}
        </span>
      </div>
      <div className="row between wrap" style={{ marginTop: 9, gap: 7 }}>
        <div className="act-rewards" style={{ marginTop: 0 }}>
          <RewardPills xp={m.reward.xp} resources={res} />
        </div>
        {m.deadline && <span className="tiny dim">مهلت: {m.deadline === todayKey() ? 'امروز' : faShort(m.deadline)}</span>}
      </div>
      {m.done && !m.claimed && (
        <button type="button" className="btn btn-sm btn-primary btn-block" style={{ marginTop: 10 }} onClick={onClaim}>
          دریافت پاداش
        </button>
      )}
    </article>
  );
}

export default function Missions({ onBack, go }: { onBack: () => void; go: (page: Page) => void }) {
  const app = useApp();
  const today = todayKey();
  const [tab, setTab] = useState<Tab>('daily');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<'count' | 'minutes'>('count');
  const [category, setCategory] = useState<string>('any');
  const [target, setTarget] = useState('5');
  const [deadline, setDeadline] = useState('');

  const daily = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const personal = useMemo(() => personalMissions(app.data), [app.data]);
  const planetary = useMemo(() => planetaryMissions(app.data.planet), [app.data.planet]);

  const claim = (key: string) => {
    app.claimMission(key);
    app.notify('پاداش مأموریت به سیاره رسید.');
  };

  const addPersonal = () => {
    const n = Number(target);
    if (!title.trim() || !Number.isFinite(n) || n < 1) {
      app.notify('عنوان و هدف عددی درست را وارد کن.');
      return;
    }
    app.addPersonalMission({
      title,
      metric,
      category,
      target: Math.round(n),
      deadline: deadline || undefined,
    });
    setTitle('');
    setTarget('5');
    setDeadline('');
    setShowForm(false);
    app.notify('هدف شخصی ساخته شد.');
  };

  return (
    <div className="page">
      <PageHeader title="مأموریت‌ها" sub="هدف‌های کوچک، ثابت و متصل به فعالیت‌ها" onBack={onBack} />

      <div className="segmented" role="tablist" aria-label="نوع مأموریت">
        {(
          [
            ['daily', 'روزانه'],
            ['personal', 'شخصی'],
            ['planetary', 'سیاره‌ای'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'seg active' : 'seg'} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'daily' && (
        <>
          <p className="tiny muted">هر روز سه مأموریت تازه از روی فعالیت‌های واقعی همان روز حساب می‌شود.</p>
          {daily.map((m) => (
            <MissionCard key={m.key} m={m} onClaim={() => claim(m.key)} />
          ))}
        </>
      )}

      {tab === 'personal' && (
        <>
          <div className="row between">
            <p className="tiny muted">هدف‌های خودت را بساز؛ پیشرفت از فعالیت‌های واقعی حساب می‌شود.</p>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowForm((v) => !v)}>
              {showForm ? 'بستن' : '+ هدف تازه'}
            </button>
          </div>

          {showForm && (
            <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field">
                <label className="field-label" htmlFor="pm-title">عنوان هدف</label>
                <input id="pm-title" className="input" value={title} maxLength={80} placeholder="مثلاً ۱۰ روز مطالعه" onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="two-col">
                <div className="field">
                  <label className="field-label" htmlFor="pm-metric">سنجش</label>
                  <select id="pm-metric" className="select" value={metric} onChange={(e) => setMetric(e.target.value as 'count' | 'minutes')}>
                    <option value="count">تعداد فعالیت</option>
                    <option value="minutes">دقیقه</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pm-target">مقدار هدف</label>
                  <input id="pm-target" className="input ltr" type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} />
                </div>
              </div>
              <div className="two-col">
                <div className="field">
                  <label className="field-label" htmlFor="pm-cat">دسته</label>
                  <select id="pm-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="any">همهٔ دسته‌ها</option>
                    {app.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pm-deadline">مهلت (اختیاری)</label>
                  <input id="pm-deadline" className="input ltr" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                </div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={addPersonal}>
                ساخت هدف
              </button>
            </section>
          )}

          {personal.length === 0 && <div className="empty">هنوز هدف شخصی نساخته‌ای.</div>}
          {personal.map((m) => {
            const raw = app.data.personalMissions.find((x) => `personal|${x.id}` === m.key);
            return (
              <div key={m.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <MissionCard m={m} onClaim={() => claim(m.key)} />
                {raw && !raw.claimed && (
                  <button type="button" className="link-btn" style={{ alignSelf: 'flex-end' }} onClick={() => app.deletePersonalMission(raw.id)}>
                    حذف هدف
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}

      {tab === 'planetary' && (
        <>
          <p className="tiny muted">این مأموریت‌ها مستقیم به توسعهٔ تمدن کمک می‌کنند. در بخش توسعه سازه بساز.</p>
          {planetary.map((m) => (
            <MissionCard key={m.key} m={m} onClaim={() => claim(m.key)} />
          ))}
          <button type="button" className="btn btn-block" onClick={() => go('develop')}>
            رفتن به توسعهٔ سیاره
          </button>
          {app.data.planet.missionsDone.some((k) => k.startsWith('planet|')) && (
            <p className="tiny dim center">
              تاکنون {faNum(app.data.planet.missionsDone.filter((k) => k.startsWith('planet|')).length)} مأموریت سیاره‌ای دریافت شده است.
            </p>
          )}
        </>
      )}
      <p className="tiny dim center">
        دستهٔ فعال: {category === 'any' ? 'همه' : categoryOf(app.data, category).name}
      </p>
    </div>
  );
}
