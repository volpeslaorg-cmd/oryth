import { useMemo, useState } from 'react';
import type { BranchId } from '../types';
import { useApp } from '../state';
import {
  BRANCHES,
  MAX_BRANCH_LEVEL,
  RESOURCES,
  branchLevelName,
  branchName,
  checkUpgrade,
  evolutionOf,
  stageOf,
  upgradeCost,
} from '../lib/game';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader, ResourceIcon } from '../components/Common';
import Icon from '../components/Icon';

export default function Develop({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const planet = app.data.planet;
  const status = useMemo(() => stageOf(planet), [planet]);
  const progress = Math.round(evolutionOf(planet) * 100);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const upgrade = (branch: BranchId) => {
    const check = checkUpgrade(planet, branch, status.stage.index, lang);
    if (!check.ok) {
      app.notify(check.reason ?? t('dev.cannotBuild'));
      return;
    }
    app.upgradeBranch(branch);
    app.notify(t('dev.builtToast', { name: branchLevelName(branch, check.nextLevel - 1, lang) }));
  };

  return (
    <div className="page">
      <PageHeader title={t('dev.title')} onBack={onBack} />

      <section className="card dev-overview" aria-label={t('home.planet')}>
        <div className="dev-progress-ring" style={{ '--progress': `${progress}%` } as React.CSSProperties}>
          <span>{num(progress, lang)}{lang === 'en' ? '%' : '٪'}</span>
        </div>
      </section>

      <section className="dev-branches">
        {BRANCHES.map((branch) => {
          const current = planet.dev[branch.id];
          const next = Math.min(MAX_BRANCH_LEVEL, current + 1);
          const cost = upgradeCost(branch.id, next);
          const check = checkUpgrade(planet, branch.id, status.stage.index, lang);
          const pct = Math.round((current / MAX_BRANCH_LEVEL) * 100);
          return (
            <div className="dev-branch-row" key={branch.id}>
              <span className="dev-branch-icon" style={{ color: branch.color }}>
                <Icon name={branch.iconName} size={19} />
              </span>
              <div className="dev-branch-meta">
                <div className="dev-branch-title">
                  <span>{branchName(branch.id, lang)}</span>
                  <span className="tiny muted">{num(current, lang)}/{num(MAX_BRANCH_LEVEL, lang)}</span>
                </div>
                <div className="dev-branch-progress">
                  <span style={{ width: `${pct}%`, background: branch.color }} />
                </div>
                {!check.maxed && (
                  <div className="row wrap" style={{ gap: 4 }}>
                    {RESOURCES.map((resource) => (
                      <span className="cost-chip" key={resource.id} style={{ padding: '2px 5px', fontSize: 9.5 }}>
                        <ResourceIcon id={resource.id} size={10} />
                        {num(cost[resource.id], lang)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="btn btn-primary dev-upgrade"
                disabled={!check.ok}
                onClick={() => upgrade(branch.id)}
              >
                <Icon name="arrow-up" size={13} />
                {t('dev.build')}
              </button>
            </div>
          );
        })}
        <button type="button" className="dev-more" onClick={() => setDetailsOpen((value) => !value)}>
          {detailsOpen ? t('dev.hideAll') : t('home.seeAll')}
        </button>
        {detailsOpen && (
          <div className="dev-details">
            {BRANCHES.map((branch) => (
              <div className="dev-detail-row" key={branch.id}>
                <span>
                  {branchName(branch.id, lang)}
                  {planet.dev[branch.id] > 0 && (
                    <span className="tiny dim"> · {branchLevelName(branch.id, planet.dev[branch.id] - 1, lang)}</span>
                  )}
                </span>
                <span>{num(planet.dev[branch.id], lang)} / {num(MAX_BRANCH_LEVEL, lang)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
