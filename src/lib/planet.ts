import type { Activity, AppData, CategoryId, Importance, PlanetState } from '../types';
import { addDays, faNum, formatMinutes, todayKey } from './date';

/* ---------- دسته‌بندی‌ها (شش دستهٔ اصلی؛ نام‌ها قابل تغییر است) ---------- */

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
  hint: string;
}

export const CATEGORIES: Category[] = [
  { id: 'mind', name: 'ذهن و یادگیری', icon: '📚', color: '#7cb8ff', hint: 'درس، کتاب، مهارت تازه' },
  { id: 'body', name: 'بدن و سلامت', icon: '🏃', color: '#4fe3a8', hint: 'ورزش، خواب، تغذیه' },
  { id: 'work', name: 'کار و سازندگی', icon: '🛠️', color: '#ffcf70', hint: 'کار، پروژه، نظم' },
  { id: 'art', name: 'هنر و خلاقیت', icon: '🎨', color: '#e79bff', hint: 'نوشتن، طراحی، موسیقی' },
  { id: 'calm', name: 'آرامش و درون', icon: '🧘', color: '#7ff0e6', hint: 'مدیتیشن، دعا، سکوت' },
  { id: 'social', name: 'رابطه و مهربانی', icon: '🤝', color: '#ff9d9d', hint: 'خانواده، دوستان، کمک' },
];

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export const IMPORTANCE_LABELS: Record<Importance, string> = {
  1: 'خیلی کم',
  2: 'کم',
  3: 'متوسط',
  4: 'زیاد',
  5: 'خیلی زیاد',
};

/* ---------- فرمول XP، سطح و منابع ---------- */

/** XP یک فعالیت: زمان + اهمیت. زمان بیش از ۴ ساعت بیشتر از ۴ ساعت حساب نمی‌شود. */
export function calcXp(minutes: number, importance: Importance): number {
  const effective = Math.min(Math.max(minutes, 1), 240);
  const base = effective * 0.8 + 12;
  const multiplier = 0.6 + importance * 0.2; // ۱ → ۰٫۸ ، ۵ → ۱٫۶
  return Math.max(5, Math.round(base * multiplier));
}

export function calcRewards(minutes: number, importance: Importance) {
  const xp = calcXp(minutes, importance);
  return {
    xp,
    crystals: Math.max(1, Math.round(xp / 25)),
    stardust: Math.max(1, Math.round(Math.max(minutes, 1) / 20)),
  };
}

/** XP لازم برای رفتن از سطح level به سطح بعد. */
export function xpToNext(level: number): number {
  return 120 + (level - 1) * 60;
}

export interface LevelInfo {
  level: number;
  into: number;
  need: number;
  pct: number;
}

export function levelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let need = xpToNext(level);
  while (remaining >= need && level < 200) {
    remaining -= need;
    level += 1;
    need = xpToNext(level);
  }
  return { level, into: remaining, need, pct: Math.min(1, remaining / need) };
}

/* ---------- مراحل تکامل سیاره ---------- */

export interface Stage {
  index: number;
  name: string;
  title: string;
  description: string;
  minXp: number;
}

export const STAGES: Stage[] = [
  {
    index: 1,
    name: 'بیداری',
    title: 'سیاره‌ای خاموش و آرام',
    description: 'سنگ و یخ در سکوت. اولین فعالیت‌های تو گرما و نور را به این جهان می‌آورند.',
    minXp: 0,
  },
  {
    index: 2,
    name: 'جوانه',
    title: 'نخستین نشانه‌های حیات',
    description: 'اقیانوس‌ها گرم‌تر شده‌اند و نخستین لایه‌های سبز روی خشکی‌ها شکل می‌گیرد.',
    minXp: 250,
  },
  {
    index: 3,
    name: 'شکوفایی',
    title: 'جنگل‌ها و ابرهای زنده',
    description: 'جنگل‌ها گسترده شده‌اند، ابرها می‌بارند و اتمسفر ضخیم‌تر و روشن‌تر است.',
    minXp: 800,
  },
  {
    index: 4,
    name: 'درخشش',
    title: 'تمدن و نور در شب',
    description: 'چراغ‌هایی در شب روشن شده‌اند. سیارهٔ تو دیگر تنها و خاموش نیست.',
    minXp: 1800,
  },
  {
    index: 5,
    name: 'کیهانِ تو',
    title: 'سیاره‌ای کامل و تابان',
    description: 'این جهان حالا آینهٔ تلاش‌های توست؛ زنده، پرنور و در اوج شکوه.',
    minXp: 3500,
  },
];

export function stageOf(totalXp: number): { stage: Stage; progress: number } {
  let current = STAGES[0];
  for (const s of STAGES) if (totalXp >= s.minXp) current = s;
  const next = STAGES[current.index];
  let progress: number;
  if (!next) progress = 1;
  else {
    const span = next.minXp - current.minXp;
    progress = Math.min(1, Math.max(0, (totalXp - current.minXp) / span));
  }
  return { stage: current, progress };
}

export const MAX_STAGE_XP = STAGES[STAGES.length - 1].minXp;

/* ---------- مأموریت‌های روزانه ---------- */

export type MissionType = 'minutes' | 'count' | 'category' | 'importance';

export interface MissionTemplate {
  id: string;
  icon: string;
  title: string;
  description: string;
  type: MissionType;
  target: number;
  category?: CategoryId;
  reward: number;
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  { id: 'min30', icon: '⏱️', title: 'نیم‌ساعت حرکت', description: 'دست‌کم ۳۰ دقیقه فعالیت ثبت کن.', type: 'minutes', target: 30, reward: 30 },
  { id: 'min60', icon: '🌠', title: 'یک ساعت برای خودت', description: 'امروز به ۶۰ دقیقه فعالیت برس.', type: 'minutes', target: 60, reward: 45 },
  { id: 'count3', icon: '🧭', title: 'سه قدم در روز', description: 'سه فعالیت مختلف ثبت کن.', type: 'count', target: 3, reward: 30 },
  { id: 'mind2', icon: '📚', title: 'ذهن فعال', description: 'دو فعالیت در دستهٔ ذهن و یادگیری ثبت کن.', type: 'category', target: 2, category: 'mind', reward: 35 },
  { id: 'body1', icon: '🏃', title: 'به بدن برس', description: 'یک فعالیت در دستهٔ بدن و سلامت ثبت کن.', type: 'category', target: 1, category: 'body', reward: 25 },
  { id: 'art1', icon: '🎨', title: 'جرقهٔ خلاقیت', description: 'یک فعالیت هنری یا خلاقانه ثبت کن.', type: 'category', target: 1, category: 'art', reward: 25 },
  { id: 'calm1', icon: '🧘', title: 'لحظهٔ آرامش', description: 'یک فعالیت برای آرامش درون ثبت کن.', type: 'category', target: 1, category: 'calm', reward: 25 },
  { id: 'social1', icon: '🤝', title: 'دست مهربان', description: 'یک فعالیت در دستهٔ رابطه و مهربانی ثبت کن.', type: 'category', target: 1, category: 'social', reward: 25 },
  { id: 'important', icon: '💎', title: 'کار مهم', description: 'یک فعالیت با اهمیت زیاد (۴ یا ۵) ثبت کن.', type: 'importance', target: 1, reward: 35 },
  { id: 'work1', icon: '🛠️', title: 'یک قدم سازنده', description: 'یک فعالیت در دستهٔ کار و سازندگی ثبت کن.', type: 'category', target: 1, category: 'work', reward: 25 },
];

export interface Mission extends MissionTemplate {
  key: string;
  date: string;
  progress: number;
  done: boolean;
  claimed: boolean;
}

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function missionsForDate(data: AppData, date: string): Mission[] {
  const seed = seedOf(date);
  const picked: MissionTemplate[] = [];
  const pool = [...MISSION_TEMPLATES];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = (seed >>> (i * 7)) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  // مأموریت‌ها را به ترتیب ثابت نشان می‌دهیم تا جای‌شان نپرد
  picked.sort((a, b) => MISSION_TEMPLATES.indexOf(a) - MISSION_TEMPLATES.indexOf(b));

  const acts = data.activities.filter((a) => a.date === date);
  return picked.map((tpl) => {
    const key = `${date}|${tpl.id}`;
    let progress = 0;
    if (tpl.type === 'minutes') progress = acts.reduce((s, a) => s + a.minutes, 0);
    else if (tpl.type === 'count') progress = acts.length;
    else if (tpl.type === 'category') progress = acts.filter((a) => a.category === tpl.category).length;
    else progress = acts.filter((a) => a.importance >= 4).length;
    return {
      ...tpl,
      key,
      date,
      progress: Math.min(progress, tpl.target),
      done: progress >= tpl.target,
      claimed: data.planet.missionsDone.includes(key),
    };
  });
}

/* ---------- بازخورد پایان روز و وضعیت کلی ---------- */

export interface Feedback {
  mood: string;
  text: string;
  tone: 'great' | 'good' | 'calm' | 'low';
}

export function dailyFeedback(acts: Activity[]): Feedback {
  if (acts.length === 0) {
    return {
      mood: 'روز آرام',
      text: 'امروز هنوز چیزی ثبت نکرده‌ای. یک کار کوچک هم کافی است تا سیاره‌ات جان بگیرد.',
      tone: 'low',
    };
  }
  const minutes = acts.reduce((s, a) => s + a.minutes, 0);
  const xp = acts.reduce((s, a) => s + a.xp, 0);
  const cats = new Set(acts.map((a) => a.category)).size;
  if (minutes >= 120 && cats >= 2) {
    return {
      mood: 'روز درخشان',
      text: `امروز ${formatMinutes(minutes)} فعالیت کردی و ${faNum(xp)} XP گرفتی. سیاره‌ات امشب روشن‌تر می‌درخشد.`,
      tone: 'great',
    };
  }
  if (minutes >= 45 || acts.length >= 3) {
    return {
      mood: 'روز خوب',
      text: `امروز ${faNum(acts.length)} فعالیت با مجموع ${formatMinutes(minutes)} ثبت کردی. ریتم خوبی گرفتی؛ همین‌طور ادامه بده.`,
      tone: 'good',
    };
  }
  return {
    mood: 'شروعی تازه',
    text: `امروز ${formatMinutes(minutes)} برای رشدت وقت گذاشتی. فردا می‌توانی کمی بیشترش کنی.`,
    tone: 'calm',
  };
}

export interface OverallStatus {
  label: string;
  description: string;
  activeDays: number;
  totalMinutes: number;
  totalXp: number;
  streak: number;
}

export function activeStreak(activities: Activity[], today = todayKey()): number {
  const days = new Set(activities.map((a) => a.date));
  let cursor = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function overallStatus(activities: Activity[], today = todayKey()): OverallStatus {
  const activeDays = new Set<string>();
  let totalMinutes = 0;
  let totalXp = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(today, -i);
    const acts = activities.filter((a) => a.date === day);
    if (acts.length > 0) activeDays.add(day);
    totalMinutes += acts.reduce((s, a) => s + a.minutes, 0);
    totalXp += acts.reduce((s, a) => s + a.xp, 0);
  }
  const streak = activeStreak(activities, today);
  const active = activeDays.size;
  let label = 'در آغاز راه';
  let description = 'هنوز داده‌ای از هفتهٔ اخیر نیست. با اولین ثبت، سفر سیاره‌ات شروع می‌شود.';
  if (active > 0) {
    if (active >= 5 && totalMinutes >= 180) {
      label = 'در مسیر درخشان';
      description = `در ۷ روز اخیر ${faNum(active)} روز فعال بودی و ${formatMinutes(totalMinutes)} برای رشدت گذاشتی. ریتم تو پایدار است.`;
    } else if (active >= 3 || totalMinutes >= 90) {
      label = 'رو به رشد';
      description = `در ۷ روز اخیر ${faNum(active)} روز فعال بودی و ${formatMinutes(totalMinutes)} فعالیت داشتی. با چند روز پیوسته‌تر، سیاره‌ات کامل‌تر می‌شود.`;
    } else {
      label = 'تازه شروع شده';
      description = `این هفته ${faNum(active)} روز فعال داشتی. هر ثبت کوچک، سیاره‌ات را یک قدم جلو می‌برد.`;
    }
  }
  return { label, description, activeDays: active, totalMinutes, totalXp, streak };
}

/* ---------- داده نمونه و داده خالی ---------- */

export function emptyPlanet(): PlanetState {
  return { totalXp: 0, crystals: 0, stardust: 0, missionsDone: [], lessonsRead: [], log: [] };
}

export function emptyData(): AppData {
  return { version: 1, activities: [], planet: emptyPlanet(), sampleActive: false };
}

export function applyRewards(planet: PlanetState, xp: number, crystals: number, stardust: number): PlanetState {
  return {
    ...planet,
    totalXp: Math.max(0, planet.totalXp + xp),
    crystals: Math.max(0, planet.crystals + crystals),
    stardust: Math.max(0, planet.stardust + stardust),
  };
}
