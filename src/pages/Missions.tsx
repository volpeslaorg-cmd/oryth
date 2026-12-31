import { useEffect, useMemo, useRef, useState } from 'react';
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
type PersonalMenu = 'metric' | 'category' | null;

function MissionCard({ m, onClaim, reward, claiming = false }: { m: Mission; onClaim: () => void; reward: ReturnType<typeof missionReward>; claiming?: boolean }) {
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
        <button type="button" className="btn btn-sm btn-primary btn-block" style={{ marginTop: 10 }} onClick={onClaim} disabled={claiming} aria-busy={claiming}>
          {t('m.claim')}
        </button>
      )}
    </article>
  );
}

function InlineMissionSelect({
  id,
  label,
  value,
  options,
  open,
  onToggle,
  onSelect,
}: {
  id: Exclude<PersonalMenu, null>;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  open: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
}) {
  return (
    <div className={`pm-select-wrap${open ? ' is-open' : ''}`}>
      <span className="field-label" id={`pm-${id}-label`}>{label}</span>
      <button
        type="button"
        className="pm-select-trigger"
        aria-labelledby={`pm-${id}-label`}
        aria-expanded={open}
        aria-controls={`pm-${id}-options`}
        onClick={onToggle}
      >
        <span>{options.find((option) => option.value === value)?.label ?? value}</span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div className="pm-select-menu" id={`pm-${id}-options`} role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`pm-select-option${option.value === value ? ' selected' : ''}`}
              onClick={() => onSelect(option.value)}
            >
              <span>{option.label}</span>
              {option.value === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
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
  const [target, setTarget] = useState('5');
  const [deadline, setDeadline] = useState('');
  const [openPersonalMenu, setOpenPersonalMenu] = useState<PersonalMenu>(null);
  const [claimingKeys, setClaimingKeys] = useState<Set<string>>(() => new Set());
  const claimingRef = useRef(new Set<string>());

  const daily = useMemo(() => dailyMissions(app.data, today), [app.data, today]);
  const personal = useMemo(() => personalMissions(app.data), [app.data]);
  const planetary = useMemo(() => planetaryMissions(app.data.planet, lang), [app.data.planet, lang]);

  useEffect(() => {
    const completed = new Set(app.data.planet.missionsDone);
    const settled = [...claimingRef.current].filter((key) => completed.has(key));
    if (settled.length === 0) return;
    for (const key of settled) claimingRef.current.delete(key);
    setClaimingKeys((current) => {
      const next = new Set(current);
      for (const key of settled) next.delete(key);
      return next;
    });
  }, [app.data.planet.missionsDone]);

  const claim = (key: string) => {
    if (claimingRef.current.has(key) || app.data.planet.missionsDone.includes(key)) return;
    claimingRef.current.add(key);
    setClaimingKeys((current) => new Set(current).add(key));
    app.claimMission(key);
    app.notify(t('m.claimedToast'));
    window.setTimeout(() => {
      if (!claimingRef.current.has(key)) return;
      claimingRef.current.delete(key);
      setClaimingKeys((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }, 1200);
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
    setOpenPersonalMenu(null);
    app.notify(t('m.goalCreated'));
  };

  const metricOptions = [
    { value: 'count', label: t('m.metric.count') },
    { value: 'minutes', label: t('m.metric.minutes') },
  ];
  const categoryOptions = [
    { value: 'any', label: t('m.anyCategory') },
    ...app.categories.map((c) => ({ value: c.id, label: catName(c, lang) })),
  ];

  return (
    <div className="page">
      <style>{`
        .pm-select-wrap{position:relative;display:flex;min-width:0;flex-direction:column;gap:6px}
        .pm-select-trigger{width:100%;min-height:42px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border:1px solid var(--line-strong);border-radius:12px;background:linear-gradient(155deg,var(--panel-2),var(--panel-solid));color:var(--text);text-align:start;font-size:12.5px}
        .pm-select-trigger svg{flex:none;color:var(--muted);transition:transform .24s cubic-bezier(.2,.8,.2,1)}
        .pm-select-wrap.is-open .pm-select-trigger{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 12%,transparent)}
        .pm-select-wrap.is-open .pm-select-trigger svg{transform:rotate(180deg)}
        .pm-select-menu{position:absolute;z-index:30;top:calc(100% + 6px);inset-inline:0;max-height:184px;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:6px;border:1px solid var(--line-strong);border-radius:13px;background:var(--panel-solid);box-shadow:0 14px 32px rgba(0,0,0,.42);transform-origin:top center;animation:pm-menu-in .24s cubic-bezier(.2,.8,.2,1) both;scrollbar-width:thin;scrollbar-color:var(--line-strong) transparent}
        .pm-select-option{width:100%;min-height:40px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border:0;border-radius:9px;background:transparent;color:var(--text);text-align:start;font-size:12px}
        .pm-select-option.selected{color:var(--accent-2);background:color-mix(in srgb,var(--accent) 13%,transparent)}
        .pm-select-option:active{background:color-mix(in srgb,var(--accent) 20%,transparent)}
        .pm-select-option svg{flex:none;color:var(--accent)}
        @keyframes pm-menu-in{from{opacity:0;transform:translateY(-5px) scaleY(.97)}to{opacity:1;transform:translateY(0) scaleY(1)}}
        @media(prefers-reduced-motion:reduce){.pm-select-trigger svg,.pm-select-menu{animation:none;transition:none}}
      `}</style>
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
            <MissionCard key={m.key} m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} claiming={claimingKeys.has(m.key)} />
          ))}
        </>
      )}

      {tab === 'personal' && (
        <>
          <div className="row between">
            <p className="tiny muted">{t('m.personalHint')}</p>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => { setShowForm((v) => !v); setOpenPersonalMenu(null); }}>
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
                <InlineMissionSelect
                  id="metric"
                  label={t('m.metric')}
                  value={metric}
                  options={metricOptions}
                  open={openPersonalMenu === 'metric'}
                  onToggle={() => setOpenPersonalMenu((current) => current === 'metric' ? null : 'metric')}
                  onSelect={(value) => { setMetric(value as 'count' | 'minutes'); setOpenPersonalMenu(null); }}
                />
                <div className="field">
                  <label className="field-label" htmlFor="pm-target">{t('m.target')}</label>
                  <input id="pm-target" className="input ltr" type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} />
                </div>
              </div>
              <div className="two-col">
                <InlineMissionSelect
                  id="category"
                  label={t('m.category')}
                  value={category}
                  options={categoryOptions}
                  open={openPersonalMenu === 'category'}
                  onToggle={() => setOpenPersonalMenu((current) => current === 'category' ? null : 'category')}
                  onSelect={(value) => { setCategory(value); setOpenPersonalMenu(null); }}
                />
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
                <MissionCard m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} claiming={claimingKeys.has(m.key)} />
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
            <MissionCard key={m.key} m={m} reward={missionReward(m.key, app.data)} onClaim={() => claim(m.key)} claiming={claimingKeys.has(m.key)} />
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
