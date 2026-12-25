import { useMemo, useState } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import { BRANCHES, MAX_BRANCH_LEVEL, evolutionOf, stageOf, totalDev } from '../lib/game';
import { faNum } from '../lib/date';
import type { Page } from '../routes';

export default function Explorer({ go }: { go: (page: Page) => void }) {
  const app = useApp();
  const planet = app.data.planet;
  const evolution = useMemo(() => evolutionOf(planet), [planet]);
  const status = useMemo(() => stageOf(planet), [planet]);
  const dev = totalDev(planet);
  const [openBranch, setOpenBranch] = useState<string>('nature');

  return (
    <div className="explorer-screen">
      <div className="explorer-stage">
        <Planet evolution={evolution} variant="explorer" />
      </div>

      <div className="explorer-top">
        <button type="button" className="icon-back" aria-label="بازگشت" onClick={() => go('home')}>
          ‹
        </button>
        <span className="explorer-pill">
          {status.stage.name} · {faNum(dev)} سازه
        </span>
        <button type="button" className="btn btn-sm" onClick={() => go('develop')}>
          توسعه
        </button>
      </div>

      <div className="explorer-panel">
        <div className="row wrap" style={{ gap: 6 }}>
          {BRANCHES.map((b) => {
            const lv = planet.dev[b.id];
            const active = openBranch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                className={active ? 'chip active' : 'chip'}
                onClick={() => setOpenBranch(b.id)}
              >
                <span>{b.icon}</span>
                {b.name}
                <span className="tiny" style={{ opacity: 0.75 }}>{faNum(lv)}</span>
              </button>
            );
          })}
        </div>

        {BRANCHES.filter((b) => b.id === openBranch).map((b) => {
          const lv = planet.dev[b.id];
          return (
            <div key={b.id} className="card card-tight" style={{ padding: 12 }}>
              <div className="row between">
                <span className="strong" style={{ fontSize: 14 }}>
                  {b.icon} {b.name}
                </span>
                <span className="tiny muted">سطح {faNum(lv)} از {faNum(MAX_BRANCH_LEVEL)}</span>
              </div>
              <p className="tiny muted" style={{ marginTop: 3 }}>{b.description}</p>
              <div className="dev-levels" style={{ marginTop: 9 }}>
                {b.levels.map((name, i) => (
                  <span
                    key={i}
                    title={name}
                    style={{
                      background: i < lv ? `linear-gradient(90deg, ${b.color}, ${b.color}cc)` : 'rgba(255,255,255,0.07)',
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {BRANCHES.filter((b) => b.id === openBranch).map((b) => {
            const lv = planet.dev[b.id];
            return (
              <div key={b.id}>
                {b.levels.map((name, i) => {
                  const unlocked = i < lv;
                  return (
                    <div key={i} className={unlocked ? 'explorer-region' : 'explorer-region locked'} style={{ marginBottom: 7 }}>
                      <span className="act-icon" style={{ color: b.color }}>{unlocked ? b.icon : '🔒'}</span>
                      <div className="grow">
                        <p className="strong" style={{ fontSize: 13 }}>
                          {name}
                          {unlocked && i === lv - 1 ? ' · سازهٔ فعال' : ''}
                        </p>
                        <p className="tiny muted">{b.effects[i]}</p>
                      </div>
                      <span className="tiny dim" style={{ alignSelf: 'center' }}>
                        {unlocked ? 'ساخته شد' : `سطح ${faNum(i + 1)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
