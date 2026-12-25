import { useMemo, useState } from 'react';
import type { BranchId } from '../types';
import { useApp } from '../state';
import {
  BRANCHES,
  MAX_BRANCH_LEVEL,
  RESOURCES,
  STAGES,
  branchInfo,
  checkUpgrade,
  stageOf,
  stageProgressText,
  totalDev,
  upgradeCost,
} from '../lib/game';
import { faNum } from '../lib/date';
import { PageHeader } from '../components/Common';

export default function Develop({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const planet = app.data.planet;
  const status = useMemo(() => stageOf(planet), [planet]);
  const [open, setOpen] = useState<BranchId | null>(null);

  const upgrade = (branch: BranchId) => {
    const check = checkUpgrade(planet, branch, status.stage.index);
    if (!check.ok) {
      app.notify(check.reason ?? 'امکان ارتقا نیست.');
      return;
    }
    app.upgradeBranch(branch);
    app.notify(`${branchInfo(branch).levels[check.nextLevel - 1]} ساخته شد!`);
  };

  return (
    <div className="page">
      <PageHeader title="توسعهٔ سیاره" sub="منابع را خرج کن تا تمدن شکل بگیرد" onBack={onBack} />

      <section className="card card-glow">
        <div className="row between">
          <div>
            <p className="strong" style={{ fontSize: 15 }}>
              مرحلهٔ {faNum(status.stage.index)}: {status.stage.name}
            </p>
            <p className="tiny muted">{status.stage.title}</p>
          </div>
          <span className="badge">{faNum(totalDev(planet))} سازه</span>
        </div>
        <p className="small muted" style={{ margin: '8px 0 10px', lineHeight: 1.85 }}>{status.stage.description}</p>
        <div className="stages-line">
          {STAGES.map((s) => {
            const state = s.index < status.stage.index ? 'done' : s.index === status.stage.index ? 'current' : '';
            return (
              <div key={s.index} className={`stage-dot ${state}`} title={s.name}>
                <i />
                <span>{s.name}</span>
              </div>
            );
          })}
        </div>
        <div className="bar good" style={{ marginTop: 10 }}>
          <span style={{ width: `${Math.round(status.progress * 100)}%` }} />
        </div>
        <p className="tiny muted" style={{ marginTop: 6 }}>{stageProgressText(status)}</p>
        {status.next && (
          <p className="tiny dim" style={{ marginTop: 4 }}>
            پاداش مرحلهٔ بعد: {status.next.unlocks.join('، ')}
          </p>
        )}
      </section>

      <section className="card card-tight">
        <div className="row between">
          <span className="strong small">منابع تو</span>
          <span className="tiny dim">با فعالیت و مأموریت به دست می‌آیند</span>
        </div>
        <div className="resource-grid" style={{ marginTop: 10 }}>
          {RESOURCES.map((r) => (
            <div key={r.id} className="resource-cell">
              <span className="res-icon" style={{ color: r.color }}>{r.icon}</span>
              <span className="res-value" style={{ color: r.color }}>{faNum(planet.resources[r.id])}</span>
              <span className="res-name">{r.name}</span>
            </div>
          ))}
        </div>
      </section>

      {BRANCHES.map((b) => {
        const lv = planet.dev[b.id];
        const nextLevel = Math.min(MAX_BRANCH_LEVEL, lv + 1);
        const cost = upgradeCost(b.id, nextLevel);
        const check = checkUpgrade(planet, b.id, status.stage.index);
        const expanded = open === b.id;
        return (
          <section key={b.id} className="card dev-card">
            <div className="dev-head">
              <span className="dev-icon" style={{ color: b.color }}>{b.icon}</span>
              <div className="grow">
                <div className="row between">
                  <span className="strong" style={{ fontSize: 15 }}>{b.name}</span>
                  <span className="tiny muted">سطح {faNum(lv)} از {faNum(MAX_BRANCH_LEVEL)}</span>
                </div>
                <p className="tiny muted" style={{ marginTop: 2 }}>{b.description}</p>
              </div>
            </div>

            <div className="dev-levels">
              {b.levels.map((name, i) => (
                <span
                  key={i}
                  title={name}
                  style={{
                    background: i < lv ? `linear-gradient(90deg, ${b.color}, ${b.color}bb)` : 'rgba(255,255,255,0.07)',
                  }}
                />
              ))}
            </div>

            {!check.maxed && (
              <>
                <div className="row between" style={{ gap: 8 }}>
                  <div className="grow">
                    <p className="small">
                      سطح بعد: <span className="strong">{b.levels[nextLevel - 1]}</span>
                    </p>
                    <p className="tiny muted">{b.effects[nextLevel - 1]}</p>
                  </div>
                  <button
                    type="button"
                    className={check.ok ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost'}
                    disabled={!check.ok}
                    onClick={() => upgrade(b.id)}
                  >
                    ساخت
                  </button>
                </div>
                <div className="cost-row">
                  {RESOURCES.map((r) => (
                    <span key={r.id} className={`cost-chip ${planet.resources[r.id] >= cost[r.id] ? 'ok' : 'lack'}`}>
                      <span style={{ color: r.color }}>{r.icon}</span>
                      {faNum(cost[r.id])} {r.name}
                    </span>
                  ))}
                </div>
                {!check.ok && check.reason && <p className="tiny" style={{ color: 'var(--warn)' }}>{check.reason}</p>}
              </>
            )}
            {check.maxed && <p className="tiny" style={{ color: 'var(--good)' }}>این شاخه کامل شده است.</p>}

            <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(expanded ? null : b.id)}>
              {expanded ? 'بستن سازه‌ها' : 'دیدن همهٔ سازه‌ها'}
            </button>
            {expanded && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {b.levels.map((name, i) => (
                  <div key={i} className="row between" style={{ fontSize: 12.5 }}>
                    <span style={{ color: i < lv ? 'var(--text)' : 'var(--dim)' }}>
                      {i < lv ? '✓' : '🔒'} {name}
                    </span>
                    <span className="tiny dim">سطح {faNum(i + 1)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
