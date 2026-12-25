import { useApp } from '../state';
import { levelInfo, stageOf, summarizeDay } from '../lib/game';
import { faNum, todayKey } from '../lib/date';
import { PageHeader } from '../components/Common';
import type { Page } from '../routes';

interface Tile {
  id: Page;
  icon: string;
  title: string;
  sub: string;
}

export default function More({ go }: { go: (page: Page) => void }) {
  const app = useApp();
  const today = summarizeDay(app.data.activities, todayKey());
  const level = levelInfo(app.data.planet.totalXp);
  const stage = stageOf(app.data.planet);

  const tiles: Tile[] = [
    { id: 'develop', icon: '🏗️', title: 'توسعهٔ سیاره', sub: 'ساخت سازه و ارتقای چهار شاخه' },
    { id: 'missions', icon: '🎯', title: 'مأموریت‌ها', sub: 'روزانه، شخصی و سیاره‌ای' },
    { id: 'ai', icon: '✦', title: 'همراه هوشمند', sub: 'گفتگو، تحلیل و پیشنهاد' },
    { id: 'reports', icon: '📊', title: 'گزارش‌ها', sub: 'تحلیل روزانه، هفتگی و ماهانه' },
    { id: 'inner', icon: '🫧', title: 'جهان درون', sub: 'یادداشت خصوصی، بدون پاداش' },
    { id: 'stories', icon: '📖', title: 'روایت‌های من', sub: 'داستان‌ها و تجربه‌های زندگی' },
    { id: 'astronomy', icon: '🔭', title: 'آموزش نجوم', sub: 'درس‌ها و آزمون‌های کوتاه' },
    { id: 'memory', icon: '🧠', title: 'حافظهٔ همراه', sub: 'مشاهده، ویرایش و پاک کردن' },
    { id: 'settings', icon: '⚙️', title: 'تنظیمات', sub: 'پشتیبان، دسته‌ها و سرویس هوش' },
  ];

  return (
    <div className="page">
      <PageHeader title="بیشتر" sub="همهٔ بخش‌های ORYTH" />

      <section className="card card-tight">
        <div className="row between">
          <div>
            <p className="strong">سطح {faNum(level.level)} · {stage.stage.name}</p>
            <p className="tiny muted">
              {faNum(app.data.planet.totalXp)} XP · امروز {faNum(today.completed.length)} فعالیت
            </p>
          </div>
          <span className="badge">{app.data.memories.length > 0 ? `${faNum(app.data.memories.length)} حافظه` : 'بدون حافظه'}</span>
        </div>
      </section>

      <div className="more-grid">
        {tiles.map((t) => (
          <button key={t.id} type="button" className="more-tile" onClick={() => go(t.id)}>
            <span className="ico">{t.icon}</span>
            <span className="ttl">{t.title}</span>
            <span className="sub">{t.sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
