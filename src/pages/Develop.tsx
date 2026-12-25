import { useMemo, useState } from 'react';
import type { BranchId } from '../types';
import { useApp } from '../state';
import {
  BRANCHES,
  MAX_BRANCH_LEVEL,
  RESOURCES,
  branchDesc,
  branchEffect,
  branchLevelName,
  branchName,
  checkUpgrade,
  evolutionOf,
  gapText,
  growthGap,
  levelInfo,
  stageOf,
  totalDev,
  upgradeCost,
} from '../lib/game';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader, ResourceCell, ResourceIcon } from '../components/Common';
import Icon from '../components/Icon';

export default function Develop({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const planet = app.data.planet;
  const status = useMemo(() => stageOf(planet), [planet]);
  const level = levelInfo(planet.totalXp);
  const dev = totalDev(planet);
  const totalStructures = MAX_BRANCH_LEVEL * BRANCHES.length;
  const [open, setOpen] = useState<BranchId | null>(null);

  const upgrade = (branch: BranchId) => {
    const check = checkUpgrade(planet, branch, status.stage.index, lang);
    if (!check.ok) {
      app.notify(check.reason ?? t('dev.cannotBuild'));
      return;
    }
    app.upgradeBranch(branch);
    app.notify(t('dev.builtToast', { name: branchLevelName(branch, check.nextLevel - 1, lang) }));
  };

  const nextGap = status.next ? gapText(growthGap(planet, status.next), lang) : [];

  return (
    <div className="page">
      <PageHeader title={t('dev.title')} sub={t('dev.sub')} onBack={onBack} />

      <section className="card card-glow">
        <div className="row between">
          <div>
            <p className="strong" style={{ fontSize: 15 }}>{t('dev.levelTitle', { n: num(level.level, lang) })}</p>
            <p className="tiny muted">
              {t('dev.levelSub', { xp: num(planet.totalXp, lang), dev: num(dev, lang) })}
            </p>
          </div>
          <span className="badge">
            {num(Math.round(evolutionOf(planet) * 100), lang)}
            {lang === 'en' ? '%' : '٪'}
          </span>
        </div>
        <p className="tiny dim" style={{ marginTop: 10 }}>{t('dev.growthTitle')}</p>
        <div className="bar good" style={{ marginTop: 6 }}>
          <span style={{ width: `${Math.round(status.progress * 100)}%` }} />
        </div>
        {status.next ? (
          <p className="tiny muted" style={{ marginTop: 6 }}>{t('dev.needMore', { list: nextGap.join(lang === 'en' ? ', ' : '، ') })}</p>
        ) : (
          <p className="tiny muted" style={{ marginTop: 6 }}>{t('dev.allMaxed')}</p>
        )}
        <p className="tiny dim" style={{ marginTop: 4 }}>
          {t('dev.structuresDone', { built: num(dev, lang), total: num(totalStructures, lang) })}
        </p>
      </section>

      <section className="card card-tight">
        <div className="row between">
          <span className="strong small">{t('dev.resourcesTitle')}</span>
          <span className="tiny dim">{t('dev.resourcesHint')}</span>
        </div>
        <div className="resource-grid" style={{ marginTop: 10 }}>
          {RESOURCES.map((r) => (
            <ResourceCell key={r.id} id={r.id} value={planet.resources[r.id]} />
          ))}
        </div>
      </section>

      {BRANCHES.map((b) => {
        const lv = planet.dev[b.id];
        const nextLevel = Math.min(MAX_BRANCH_LEVEL, lv + 1);
        const cost = upgradeCost(b.id, nextLevel);
        const check = checkUpgrade(planet, b.id, status.stage.index, lang);
        const expanded = open === b.id;
        return (
          <section key={b.id} className="card dev-card">
            <div className="dev-head">
              <span className="dev-icon" style={{ color: b.color }}>
                <Icon name={b.iconName} size={22} color={b.color} />
              </span>
              <div className="grow">
                <div className="row between">
                  <span className="strong" style={{ fontSize: 15 }}>{branchName(b.id, lang)}</span>
                  <span className="tiny muted">{t('dev.levelOf', { n: num(lv, lang), m: num(MAX_BRANCH_LEVEL, lang) })}</span>
                </div>
                <p className="tiny muted" style={{ marginTop: 2 }}>{branchDesc(b.id, lang)}</p>
              </div>
            </div>

            <div className="dev-levels">
              {b.levels.map((_, i) => (
                <span
                  key={i}
                  title={branchLevelName(b.id, i, lang)}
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
                      {t('dev.nextLevel', { name: '' })}<span className="strong">{branchLevelName(b.id, nextLevel - 1, lang)}</span>
                    </p>
                    <p className="tiny muted">{branchEffect(b.id, nextLevel - 1, lang)}</p>
                  </div>
                  <button
                    type="button"
                    className={check.ok ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost'}
                    disabled={!check.ok}
                    onClick={() => upgrade(b.id)}
                  >
                    {t('dev.build')}
                  </button>
                </div>
                <div className="cost-row">
                  {RESOURCES.map((r) => (
                    <span key={r.id} className={`cost-chip ${planet.resources[r.id] >= cost[r.id] ? 'ok' : 'lack'}`}>
                      <ResourceIcon id={r.id} size={12} />
                      {num(cost[r.id], lang)} {t(`res.${r.id}`)}
                    </span>
                  ))}
                </div>
                {!check.ok && check.reason && <p className="tiny" style={{ color: 'var(--warn)' }}>{check.reason}</p>}
              </>
            )}
            {check.maxed && <p className="tiny" style={{ color: 'var(--good)' }}>{t('dev.maxed')}</p>}

            <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(expanded ? null : b.id)}>
              {expanded ? t('dev.hideAll') : t('dev.showAll')}
            </button>
            {expanded && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {b.levels.map((_, i) => (
                  <div key={i} className="row between" style={{ fontSize: 12.5 }}>
                    <span className="row" style={{ gap: 6, color: i < lv ? 'var(--text)' : 'var(--dim)' }}>
                      <Icon name={i < lv ? 'check' : 'lock'} size={14} />
                      {branchLevelName(b.id, i, lang)}
                    </span>
                    <span className="tiny dim">{t('dev.structureLevel', { n: num(i + 1, lang) })}</span>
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
