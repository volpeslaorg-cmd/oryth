import type { Activity, AppData, CategoryId, Importance, PlanetLog } from '../types';
import { addDays, todayKey } from './date';
import { applyRewards, calcRewards, emptyPlanet } from './planet';

const SAMPLE_IDEAS: { title: string; category: CategoryId; note?: string }[] = [
  { title: 'مطالعهٔ کتاب', category: 'mind', note: 'بیست صفحه از کتاب تازه' },
  { title: 'پیاده‌روی صبحگاهی', category: 'body' },
  { title: 'کد نوشتن برای پروژه', category: 'work' },
  { title: 'تمرین طراحی', category: 'art' },
  { title: 'مدیتیشن کوتاه', category: 'calm' },
  { title: 'تماس با یک دوست', category: 'social' },
  { title: 'زبان‌آموزی', category: 'mind' },
  { title: 'ورزش خانگی', category: 'body' },
  { title: 'مرتب کردن میز کار', category: 'work' },
  { title: 'نوشتن دفتر خاطرات', category: 'art' },
  { title: 'کمک به همکار', category: 'social' },
  { title: 'قدم زدن در طبیعت', category: 'calm' },
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeSampleData(): AppData {
  const rand = seeded(20261224);
  const today = todayKey();
  const activities: Activity[] = [];
  const log: PlanetLog[] = [];
  let planet = emptyPlanet();

  for (let d = 13; d >= 0; d--) {
    const date = addDays(today, -d);
    // آخر هفته‌ها کمی سبک‌تر، روزها ۲ تا ۴ فعالیت
    const isRest = d === 9 || d === 5 || d === 2;
    const count = isRest ? 1 : 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const idea = SAMPLE_IDEAS[Math.floor(rand() * SAMPLE_IDEAS.length)];
      const minutes = 15 + Math.floor(rand() * 70);
      const importance = (2 + Math.floor(rand() * 4)) as Importance;
      const rewards = calcRewards(minutes, importance);
      const startHour = 7 + Math.floor(rand() * 12);
      const startMin = [0, 15, 30, 45][Math.floor(rand() * 4)];
      const endTotal = startHour * 60 + startMin + minutes;
      const pad = (n: number) => String(n).padStart(2, '0');
      activities.push({
        id: `s-${date}-${i}`,
        title: idea.title,
        note: idea.note,
        category: idea.category,
        date,
        startTime: `${pad(startHour)}:${pad(startMin)}`,
        endTime: `${pad(Math.floor((endTotal / 60) % 24))}:${pad(endTotal % 60)}`,
        minutes,
        importance,
        ...rewards,
        createdAt: new Date(`${date}T12:00:00`).toISOString(),
      });
      planet = applyRewards(planet, rewards.xp, rewards.crystals, rewards.stardust);
    }
  }

  log.push({
    id: 'l-sample-1',
    date: addDays(today, -13),
    kind: 'note',
    text: 'داده نمونه بارگذاری شد؛ سیارهٔ تو سفرش را آغاز کرد',
  });

  return { version: 1, activities, planet: { ...planet, log }, sampleActive: true };
}

export { todayKey };
