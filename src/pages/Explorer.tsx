import { useMemo, useState } from 'react';
import type { BranchId } from '../types';
import { useApp } from '../state';
import Planet from '../components/Planet';
import Icon from '../components/Icon';
import {
  BRANCHES,
  MAX_BRANCH_LEVEL,
  branchDesc,
  branchEffect,
  branchLevelName,
  branchName,
  evolutionOf,
  levelInfo,
  totalDev,
} from '../lib/game';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import type { Page } from '../routes';

export default function Explorer({ go }: { go: (page: Page) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const planet = app.data.planet;
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const level = levelInfo(planet.totalXp);
  const dev = totalDev(planet);
  const [openBranch, setOpenBranch] = useState<BranchId>(() => {
    const firstBuilt = BRANCHES.find((b) => planet.dev[b.id] > 0);
    return firstBuilt ? firstBuilt.id : 'nature';
  });

  const branch = BRANCHES.find((b) => b.id === openBranch) ?? BRANCHES[0];
  const lv = planet.dev[branch.id];

  return (
    <div className="explorer-screen">
      <div className="explorer-stage">
        <Planet
          evolution={evolution}
          variant="explorer"
          quality={app.data.prefs.quality}
          motion={app.data.prefs.motion}
          dev={planet.dev}
          focusBranch={openBranch}
          onPickBranch={(picked) => setOpenBranch(picked)}
        />
      </div>

      <div className="explorer-top">
        <button type="button" className="icon-back" aria-label={t('exp.back')} onClick={() => go('home')}>
          <Icon name="back" size={20} />
        </button>
        <span className="explorer-pill">
          {t('exp.pill', { level: num(level.level, lang), n: num(dev, lang) })}
        </span>
        <button type="button" className="btn btn-sm" onClick={() => go('develop')}>
          {t('exp.develop')}
        </button>
      </div>

      <div className="explorer-panel">
        <p className="tiny muted" style={{ lineHeight: 1.8 }}>{t('exp.hint')}</p>

        <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label={t('exp.branchAria')}>
          {BRANCHES.map((b) => {
            const active = openBranch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'chip active' : 'chip'}
                onClick={() => setOpenBranch(b.id)}
              >
                <Icon name={b.iconName} size={14} color={active ? undefined : b.color} />
                {branchName(b.id, lang)}
                <span className="tiny" style={{ opacity: 0.75 }}>{num(planet.dev[b.id], lang)}</span>
              </button>
            );
          })}
        </div>

        <div className="card card-tight" style={{ padding: 12 }}>
          <div className="row between">
            <span className="strong row" style={{ fontSize: 14, gap: 7 }}>
              <Icon name={branch.iconName} size={18} color={branch.color} />
              {branchName(branch.id, lang)}
            </span>
            <span className="tiny muted" style={{ display: 'flow-root' }}>
              {t('dev.levelOf', { n: num(lv, lang), m: num(MAX_BRANCH_LEVEL, lang) })}
            </span>
          </div>
          <p className="tiny muted" style={{ marginTop: 3 }}>{branchDesc(branch.id, lang)}</p>
          <div className="dev-levels" style={{ marginTop: 9 }}>
            {branch.levels.map((_, i) => (
              <span
                key={i}
                title={branchLevelName(branch.id, i, lang)}
                style={{
                  background: i < lv ? `linear-gradient(90deg, ${branch.color}, ${branch.color}cc)` : 'rgba(255,255,255,0.07)',
                }}
              />
            ))}
          </div>
          <p className="tiny dim" style={{ marginTop: 8 }}>
            {t('exp.structuresOnSurface', { n: num(Math.max(0, lv), lang) })}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="tiny dim">{t('exp.regionsTitle')}</p>
          {branch.levels.map((_, i) => {
            const unlocked = i < lv;
            return (
              <div key={i} className={unlocked ? 'explorer-region' : 'explorer-region locked'}>
                <span className="act-icon" style={{ color: unlocked ? branch.color : 'var(--dim)' }}>
                  <Icon name={unlocked ? branch.iconName : 'lock'} size={18} color={unlocked ? branch.color : undefined} />
                </span>
                <div className="grow">
                  <p className="strong" style={{ fontSize: 13 }}>
                    {branchLevelName(branch.id, i, lang)}
                    {unlocked && i === lv - 1 ? ` · ${t('c.activeStructure')}` : ''}
                  </p>
                  <p className="tiny muted">{branchEffect(branch.id, i, lang)}</p>
                </div>
                <span className="tiny dim" style={{ alignSelf: 'center' }}>
                  {unlocked ? t('exp.regionBuilt') : t('exp.regionLocked', { n: num(i + 1, lang) })}
                </span>
              </div>
            );
          })}
        </div>

        <p className="tiny dim center">{t('exp.focusHint')}</p>
      </div>
    </div>
  );
}
