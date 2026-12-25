import type { Activity, AppData, Importance, Lang } from '../types';
import { addDays, todayKey } from './date';
import { categoryOf } from './game';
import { scoreActivity } from './scoring';
import { emptyData, emptyPlanet } from './storage';

const SAMPLE_IDEAS: { title: string; titleEn: string; category: string; note?: string; noteEn?: string }[] = [
  { title: 'مطالعهٔ کتاب', titleEn: 'Reading a book', category: 'learn', note: 'بیست صفحه از کتاب تازه', noteEn: 'Twenty pages of a new book' },
  { title: 'کمک به یک دوست', titleEn: 'Helping a friend', category: 'kindness' },
  { title: 'پیاده‌روی صبحگاهی', titleEn: 'Morning walk', category: 'health' },
  { title: 'طراحی و نوشتن', titleEn: 'Design and writing', category: 'art' },
  { title: 'جمع کردن زباله‌های حیاط', titleEn: 'Cleaning up the yard', category: 'environment' },
  { title: 'مرتب کردن میز کار', titleEn: 'Tidying the desk', category: 'responsibility' },
  { title: 'یادگیری زبان', titleEn: 'Learning a language', category: 'learn' },
  { title: 'ورزش خانگی', titleEn: 'Home workout', category: 'health' },
  { title: 'تماس با خانواده', titleEn: 'Calling family', category: 'kindness' },
  { title: 'نوشتن خاطرهٔ روز', titleEn: 'Writing a journal entry', category: 'art' },
  { title: 'آبیاری گیاهان', titleEn: 'Watering the plants', category: 'environment' },
  { title: 'برنامه‌ریزی هفته', titleEn: 'Planning the week', category: 'responsibility' },
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeSampleData(lang: Lang = 'fa'): AppData {
  const rand = seeded(20261225);
  const today = todayKey();
  const data = emptyData();
  const activities: Activity[] = [];
  let totalXp = 0;
  const resources = { knowledge: 0, life: 0, energy: 0, matter: 0 };

  for (let d = 13; d >= 0; d--) {
    const date = addDays(today, -d);
    const isRest = d === 9 || d === 5 || d === 2;
    const count = isRest ? 1 : 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const idea = SAMPLE_IDEAS[Math.floor(rand() * SAMPLE_IDEAS.length)];
      const minutes = 15 + Math.floor(rand() * 70);
      const importance = (2 + Math.floor(rand() * 4)) as Importance;
      const cat = categoryOf(data, idea.category);
      const rewards = scoreActivity({ minutes, importance, completed: true, weights: cat.weights });
      const startHour = 7 + Math.floor(rand() * 12);
      const startMin = [0, 15, 30, 45][Math.floor(rand() * 4)];
      const endTotal = startHour * 60 + startMin + minutes;
      const pad = (n: number) => String(n).padStart(2, '0');
      activities.push({
        id: `s-${date}-${i}`,
        title: lang === 'en' ? idea.titleEn : idea.title,
        note: lang === 'en' ? idea.noteEn : idea.note,
        category: idea.category,
        date,
        startTime: `${pad(startHour)}:${pad(startMin)}`,
        endTime: `${pad(Math.floor((endTotal / 60) % 24))}:${pad(endTotal % 60)}`,
        minutes,
        timeMode: 'manual',
        completed: true,
        importance,
        ...rewards,
        createdAt: new Date(`${date}T12:00:00`).toISOString(),
      });
      totalXp += rewards.xp;
      resources.knowledge += rewards.resources.knowledge;
      resources.life += rewards.resources.life;
      resources.energy += rewards.resources.energy;
      resources.matter += rewards.resources.matter;
    }
  }

  // چند سازهٔ نمونه برای اینکه سیاره زنده به نظر برسد
  const dev = { nature: 2, science: 1, infrastructure: 2, exploration: 1 };

  const planet = emptyPlanet();
  data.activities = activities;
  data.planet = {
    ...planet,
    totalXp,
    resources,
    earned: { ...resources },
    dev,
    log: [
      {
        id: 'l-sample-1',
        date: addDays(today, -13),
        kind: 'note',
        text: lang === 'en' ? 'Sample data loaded; your planet started its journey' : 'داده نمونه بارگذاری شد؛ سیارهٔ تو سفرش را آغاز کرد',
      },
      { id: 'l-sample-2', date: addDays(today, -4), kind: 'build', text: lang === 'en' ? 'First forests formed on the planet' : 'جنگل‌های نخستین در سیاره شکل گرفت' },
    ],
  };
  data.sampleActive = true;
  return data;
}
