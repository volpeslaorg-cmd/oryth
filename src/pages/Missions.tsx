import { useMemo, useState } from 'react';
import { useApp } from '../state';
import type { Page } from '../routes';
import {
  catName,
  categoryOf,
  dailyMissions,
  personalMissions,
  planetaryMissions,
  missionReward,
  type Mission,
} from '../lib/game';
import { num, shortDate, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import { MissionIcon, PageHeader, RewardPills } from '../components/Common';
import Icon from '../components/Icon';

type Tab = 'daily' | 'personal' | 'planetary';

function MissionCard({ m, onClaim, reward }: { m: Mission; onClaim: () => void; reward: ReturnType<typeof missionReward> }) {
  const { t, lang } = useT();
  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
  const res = {
    knowledge: reward.resources.knowledge ?? 0,
    life: reward.resources.life ?? 0,
    energy: reward.resources.energy ?? 0,
    matter: reward.resources.matter ?? 0,
  };
  return (
    <article className={m.claimed ? 'card card-tight' : m.done ? 'card card-tight card-glow' : 'card card-tight'}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <p className="strong row" style={{ fontSize: 13.5, gap: 7 }}>
            <MissionIcon name={m.icon} category={m.category} size={17} />
            {m.title}
          </p>
          <p className="tiny muted" style={{ marginTop: 3 }}>{m.description}</p>
        </div>
        {m.claimed ? <span className="badge">{t('m.claimed')}</span> : m.done ? <span className="badge">{t('m.ready')}</span> : null}
      </div>
      <div className="row between" style={{ marginTop: 9 }}>
        <div className="bar grow">
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="tiny muted">
          {num(m.progress, lang)} / {num(m.target, lang)}
        </span>
      </div>
      <div className="row between wrap" style={{ marginTop: 9, gap: 7 }}>
        <div className="act-rewards" style={{ marginTop: 0 }}>
          <RewardPills xp={reward.xp} resources={res} />
        </div>
        {m.deadline && (
          <span className="tiny dim">
            {t('m.deadline', { date: m.deadline === todayKey() ? t('c.today') : shortDate(m.deadline, lang) })}
          </span>
        )}
      </div>
      {m.done && !m.claimed && (
        <button type="button" className="btn btn-sm btn-primary btn-block" style={{ marginTop: 10 }} onClick={onClaim}>
          {t('m.claim')}
        </button>
      )}
    </article>
  );
}

export default function Missions({ onBack, go }: { onBack: () => void; go: (page: Page) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const today = todayKey();
  const [tab, setTab] = useState<Tab>('daily');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<'count' | 'minutes'>('count');
  const [category, setCategory] = useState<string>('any');
  const [openDropdown, setOpenDropdown] = useState<'metric' | 'category' | null>(null);
  const [target, setTarget] = useState('5');
  const [deadline, setDeadline] = useState('');

  const daily = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const personal = useMemo(() => personalMissions(app.data), [app.data]);
  const planetary = useMemo(() => planetaryMissions(app.data.planet, lang), [app.data.planet, lang]);

  const claim = (key: string) => {
    app.claimMission(key);
    app.notify(t('m.claimedToast'));
  };

  const addPersonal = () => {
    const n = Number(target);
    if (!title.trim() || !Number.isFinite(n) || n < 1) {
      app.notify(t('m.needValid'));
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
    app.notify(t('m.goalCreated'));
  };

  return (
    <div className="page">
      <PageHeader title={t('m.title')} sub={t('m.sub')} onBack={onBack} />

      <div className="segmented" role="tablist" aria-label={t('m.tabAria')}>
        {(
          [
            ['daily', 'm.tab.daily'],
            ['personal', 'm.tab.personal'],
            ['planetary', 'm.tab.planetary'],
          ] as const
        ).map(([id, labelKey]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'seg active' : 'seg'} onClick={() => setTab(id)}>
            {t(labelKey)}
          </button>
        ))}
      </div>

      {tab === 'daily' && (
        <>
          <p className="tiny muted">{t('m.dailyHint')}</p>
          {daily.map((m) => (
            <MissionCard key={m.key} m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} />
          ))}
        </>
      )}

      {tab === 'personal' && (
        <>
          <div className="row between">
            <p className="tiny muted">{t('m.personalHint')}</p>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowForm((v) => !v)}>
              {showForm ? t('m.closeForm') : t('m.newGoal')}
            </button>
          </div>

          {showForm && (
            <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field">
                <label className="field-label" htmlFor="pm-title">{t('m.goalTitle')}</label>
                <input id="pm-title" className="input" value={title} maxLength={80} placeholder={t('m.goalTitlePlaceholder')} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="two-col">
                <div className="field mission-select-field">
                  <span className="field-label" id="pm-metric-label">{t('m.metric')}</span>
                  <div className="mission-select-wrap">
                    <button id="pm-metric" type="button" className="select mission-select-trigger" aria-labelledby="pm-metric-label" aria-haspopup="listbox" aria-expanded={openDropdown === 'metric'} onClick={() => setOpenDropdown((v) => v === 'metric' ? null : 'metric')}>
                      <span>{metric === 'count' ? t('m.metric.count') : t('m.metric.minutes')}</span>
                      <Icon name="chevron-down" size={16} />
                    </button>
                    {openDropdown === 'metric' && (
                      <div className="mission-select-menu" role="listbox" aria-label={t('m.metric')}>
                        {([{ value: 'count', label: t('m.metric.count') }, { value: 'minutes', label: t('m.metric.minutes') }] as const).map((option) => (
                          <button key={option.value} type="button" role="option" aria-selected={metric === option.value} className={metric === option.value ? 'mission-select-option active' : 'mission-select-option'} onClick={() => { setMetric(option.value); setOpenDropdown(null); }}>
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pm-target">{t('m.target')}</label>
                  <input id="pm-target" className="input ltr" type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} />
                </div>
              </div>
              <div className="two-col">
                <div className="field mission-select-field">
                  <span className="field-label" id="pm-cat-label">{t('m.category')}</span>
                  <div className="mission-select-wrap">
                    <button id="pm-cat" type="button" className="select mission-select-trigger" aria-labelledby="pm-cat-label" aria-haspopup="listbox" aria-expanded={openDropdown === 'category'} onClick={() => setOpenDropdown((v) => v === 'category' ? null : 'category')}>
                      <span>{category === 'any' ? t('m.anyCategory') : catName(categoryOf(app.data, category), lang)}</span>
                      <Icon name="chevron-down" size={16} />
                    </button>
                    {openDropdown === 'category' && (
                      <div className="mission-select-menu" role="listbox" aria-label={t('m.category')}>
                        <button type="button" role="option" aria-selected={category === 'any'} className={category === 'any' ? 'mission-select-option active' : 'mission-select-option'} onClick={() => { setCategory('any'); setOpenDropdown(null); }}>
                          {t('m.anyCategory')}
                        </button>
                        {app.categories.map((c) => (
                          <button key={c.id} type="button" role="option" aria-selected={category === c.id} className={category === c.id ? 'mission-select-option active' : 'mission-select-option'} onClick={() => { setCategory(c.id); setOpenDropdown(null); }}>
                            {catName(c, lang)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pm-deadline">{t('m.deadlineLabel')}</label>
                  <input id="pm-deadline" className="input ltr" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                </div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={addPersonal}>
                {t('m.createGoal')}
              </button>
            </section>
          )}

          {personal.length === 0 && <div className="empty">{t('m.noPersonal')}</div>}
          {personal.map((m) => {
            const raw = app.data.personalMissions.find((x) => `personal|${x.id}` === m.key);
            return (
              <div key={m.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <MissionCard m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} />
                {raw && !raw.claimed && (
                  <button type="button" className="link-btn" style={{ alignSelf: 'flex-end' }} onClick={() => app.deletePersonalMission(raw.id)}>
                    {t('m.deleteGoal')}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}

      {tab === 'planetary' && (
        <>
          <p className="tiny muted">{t('m.planetaryHint')}</p>
          {planetary.map((m) => (
            <MissionCard key={m.key} m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} />
          ))}
          <button type="button" className="btn btn-block" onClick={() => go('develop')}>
            <Icon name="building" size={16} />
            {t('m.goDevelop')}
          </button>
          {app.data.planet.missionsDone.some((k) => k.startsWith('planet|')) && (
            <p className="tiny dim center">
              {t('m.planetaryDone', { n: num(app.data.planet.missionsDone.filter((k) => k.startsWith('planet|')).length, lang) })}
            </p>
          )}
        </>
      )}
      <p className="tiny dim center">
        {t('m.activeCategory', { name: category === 'any' ? t('c.all') : catName(categoryOf(app.data, category), lang) })}
      </p>
    </div>
  );
}
