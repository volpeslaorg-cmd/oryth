import { useApp } from '../state';
import { levelInfo, summarizeDay } from '../lib/game';
import { num, todayKey } from '../lib/date';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';
import type { Page } from '../routes';

interface Tile {
  id: Page;
  icon: string;
  title: TKey;
  sub: TKey;
}

const GROUPS: { title: TKey; tiles: Tile[] }[] = [
  {
    title: 'more.group.world',
    tiles: [
      { id: 'develop', icon: 'building', title: 'dev.title', sub: 'more.develop.sub' },
      { id: 'explorer', icon: 'planet', title: 'home.explorer', sub: 'more.explorer.sub' },
      { id: 'astronomy', icon: 'telescope', title: 'ast.title', sub: 'more.astronomy.sub' },
    ],
  },
  {
    title: 'more.group.life',
    tiles: [
      { id: 'missions', icon: 'target', title: 'm.title', sub: 'more.missions.sub' },
      { id: 'reports', icon: 'chart', title: 'rep.title', sub: 'more.reports.sub' },
      { id: 'stories', icon: 'book', title: 'st.title', sub: 'more.stories.sub' },
    ],
  },
  {
    title: 'more.group.system',
    tiles: [
      { id: 'ai', icon: 'sparkles', title: 'ai.title', sub: 'more.ai.sub' },
      { id: 'memory', icon: 'brain', title: 'mem.title', sub: 'more.memory.sub' },
      { id: 'settings', icon: 'settings', title: 'set.title', sub: 'more.settings.sub' },
    ],
  },
];

export default function More({ go }: { go: (page: Page) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const today = summarizeDay(app.data.activities, todayKey());
  const level = levelInfo(app.data.planet.totalXp);
  const memoryCount = app.data.memories.length;

  return (
    <div className="page">
      <PageHeader title={t('more.title')} sub={t('more.sub')} />

      <section className="card card-tight">
        <div className="row between">
          <div>
            <p className="strong">{t('c.level', { n: num(level.level, lang) })}</p>
            <p className="tiny muted">
              {num(app.data.planet.totalXp, lang)} XP · {t('more.todayCount', { n: num(today.completed.length, lang) })}
            </p>
          </div>
          <span className="badge">
            {memoryCount > 0 ? t('more.memoriesCount', { n: num(memoryCount, lang) }) : t('more.noMemories')}
          </span>
        </div>
      </section>

      {GROUPS.map((group) => (
        <section key={group.title} className="more-section">
          <h2 className="section-title">{t(group.title)}</h2>
          <div className="more-grid">
            {group.tiles.map((tile) => (
              <button key={tile.id} type="button" className="more-tile" onClick={() => go(tile.id)}>
                <span className="ico"><Icon name={tile.icon} size={19} /></span>
                <span className="ttl">{t(tile.title)}</span>
                <span className="sub">{t(tile.sub)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
