import { useMemo } from 'react';
import { useApp } from '../state';
import Planet from '../components/Planet';
import { faNum } from '../lib/date';
import { MAX_STAGE_XP, STAGES, levelInfo, stageOf } from '../lib/planet';

interface ExplorerProps {
  onBack: () => void;
}

export default function Explorer({ onBack }: ExplorerProps) {
  const app = useApp();
  const totalXp = app.data.planet.totalXp;
  const level = useMemo(() => levelInfo(totalXp), [totalXp]);
  const { stage } = useMemo(() => stageOf(totalXp), [totalXp]);
  const evolution = Math.min(1, totalXp / MAX_STAGE_XP);

  return (
    <div className="explorer">
      <div className="explorer-stage">
        <Planet evolution={evolution} variant="explorer" />
      </div>

      <div className="explorer-top">
        <button type="button" className="explorer-back" onClick={onBack}>
          <span aria-hidden="true">→</span>
          بازگشت
        </button>
        <span className="explorer-brand" dir="ltr">
          ORYTH
        </span>
      </div>

      <div className="explorer-info">
        <div className="explorer-title-row">
          <div>
            <h2>سیارهٔ من</h2>
            <p className="explorer-stage-name">
              مرحلهٔ {faNum(stage.index)} از {faNum(STAGES.length)} · {stage.name}
            </p>
          </div>
          <div className="explorer-level">
            <span>سطح</span>
            <strong>{faNum(level.level)}</strong>
          </div>
        </div>
        <p className="explorer-desc">{stage.description}</p>
        <div className="explorer-chips">
          <span>🌊 اقیانوس‌ها</span>
          <span>☁️ ابرها</span>
          <span>🌫️ اتمسفر</span>
          <span>🌲 خشکی‌ها</span>
          {stage.index >= 4 && <span>✨ چراغ‌های شب</span>}
        </div>
        <p className="explorer-hint">
          برای گرداندن سیاره بکش؛ با دو انگشت یا چرخ ماوس نزدیک و دور شو. هر فعالیتی که ثبت کنی، این
          جهان را کمی زنده‌تر می‌کند.
        </p>
      </div>
    </div>
  );
}
