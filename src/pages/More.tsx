import { useApp } from '../state';
import { levelInfo, summarizeDay } from '../lib/game';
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

  const groups: { title: string; tiles: Tile[] }[] = [
    { title: 'جهان و کاوش', tiles: [
      { id: 'develop', icon: '🏗️', title: 'توسعهٔ سیاره', sub: 'ساخت سازه و ارتقای چهار شاخه' },
      { id: 'explorer', icon: '🪐', title: 'کاوش سیاره', sub: 'مشاهدهٔ جهان سه‌بعدی و سازه‌ها' },
      { id: 'astronomy', icon: '🔭', title: 'آموزش نجوم', sub: 'درس‌ها و آزمون‌های کوتاه' },
    ] },
    { title: 'پیشرفت و زندگی', tiles: [
      { id: 'missions', icon: '🎯', title: 'مأموریت‌ها', sub: 'روزانه، شخصی و سیاره‌ای' },
      { id: 'reports', icon: '📊', title: 'گزارش‌ها', sub: 'تحلیل روزانه، هفتگی و ماهانه' },
      { id: 'stories', icon: '📖', title: 'روایت‌های من', sub: 'داستان‌ها و تجربه‌های زندگی' },
    ] },
    { title: 'همراه و سیستم', tiles: [
      { id: 'ai', icon: '✦', title: 'همراه هوشمند', sub: 'گفتگو، تحلیل و پیشنهاد' },
      { id: 'memory', icon: '🧠', title: 'حافظهٔ همراه', sub: 'مشاهده، ویرایش و پاک کردن' },
      { id: 'settings', icon: '⚙️', title: 'تنظیمات', sub: 'پشتیبان، دسته‌ها و سرویس هوش' },
    ] },
  ];

  return (
    <div className="page">
      <PageHeader title="بیشتر" sub="همهٔ بخش‌های ORYTH" />

      <section className="card card-tight">
        <div className="row between">
          <div>
            <p className="strong">سطح {faNum(level.level)}</p>
            <p className="tiny muted">
              {faNum(app.data.planet.totalXp)} XP · امروز {faNum(today.completed.length)} فعالیت
            </p>
          </div>
          <span className="badge">{app.data.memories.length > 0 ? `${faNum(app.data.memories.length)} حافظه` : 'بدون حافظه'}</span>
        </div>
      </section>

      {groups.map((group) => (
        <section key={group.title} className="more-section">
          <h2 className="section-title">{group.title}</h2>
          <div className="more-grid">
            {group.tiles.map((t) => (
              <button key={t.id} type="button" className="more-tile" onClick={() => go(t.id)}>
                <span className="ico">{t.icon}</span>
                <span className="ttl">{t.title}</span>
                <span className="sub">{t.sub}</span>
              </button>
            ))}
          </div>
        </section>
      ))}>
    </div>
  );
}
