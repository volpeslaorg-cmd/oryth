import type { Activity, AppData, Category, Importance } from '../types';
import { addDays, todayKey } from './date';
import { CATEGORIES, categoryOf } from './game';
import { scoreActivity } from './scoring';
import { emptyData, emptyPlanet } from './storage';

const SAMPLE_IDEAS: { title: string; category: string; note?: string }[] = [
  { title: 'مطالعهٔ کتاب', category: 'learn', note: 'بیست صفحه از کتاب تازه' },
  { title: 'کمک به یک دوست', category: 'kindness' },
  { title: 'پیاده‌روی صبحگاهی', category: 'health' },
  { title: 'طراحی و نوشتن', category: 'art' },
  { title: 'جمع کردن زباله‌های حیاط', category: 'environment' },
  { title: 'مرتب کردن میز کار', category: 'responsibility' },
  { title: 'یادگیری زبان', category: 'learn' },
  { title: 'ورزش خانگی', category: 'health' },
  { title: 'تماس با خانواده', category: 'kindness' },
  { title: 'نوشتن خاطرهٔ روز', category: 'art' },
  { title: 'آبیاری گیاهان', category: 'environment' },
  { title: 'برنامه‌ریزی هفته', category: 'responsibility' },
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeSampleData(): AppData {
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
        title: idea.title,
        note: idea.note,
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
  const sampleCategories: Category[] = CATEGORIES;
  void sampleCategories;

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
        text: 'داده نمونه بارگذاری شد؛ سیارهٔ تو سفرش را آغاز کرد',
      },
      { id: 'l-sample-2', date: addDays(today, -4), kind: 'build', text: 'جنگل‌های نخستین در سیاره شکل گرفت' },
    ],
  };
  data.sampleActive = true;
  return data;
}
