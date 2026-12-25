import type {
  Activity,
  AppData,
  BranchId,
  Category,
  Importance,
  PlanetState,
  ResourceId,
  Resources,
} from '../types';
import { addDays, faNum, formatMinutes, todayKey } from './date';
import { hasResources, ZERO_RESOURCES } from './scoring';

/* ---------- چهار منبع اصلی ---------- */

export interface ResourceInfo {
  id: ResourceId;
  name: string;
  icon: string;
  color: string;
  hint: string;
}

export const RESOURCES: ResourceInfo[] = [
  { id: 'knowledge', name: 'دانش', icon: '✦', color: '#5aa9ff', hint: 'یادگیری و دانستن' },
  { id: 'life', name: 'زندگی', icon: '❀', color: '#ff7eb6', hint: 'کارهای سازنده و معنادار' },
  { id: 'energy', name: 'انرژی', icon: '⚡', color: '#ffc857', hint: 'تلاش، نظم و پیوستگی' },
  { id: 'matter', name: 'ماده', icon: '◆', color: '#7be0a8', hint: 'منبع ساخت‌وساز سیاره' },
];

export const RESOURCE_IDS: ResourceId[] = ['knowledge', 'life', 'energy', 'matter'];

export function resourceInfo(id: ResourceId): ResourceInfo {
  return RESOURCES.find((r) => r.id === id) ?? RESOURCES[0];
}

/* ---------- شش دستهٔ اصلی ---------- */

export const CATEGORIES: Category[] = [
  {
    id: 'learn',
    name: 'دانش و یادگیری',
    icon: '📚',
    color: '#5aa9ff',
    weights: { knowledge: 0.6, life: 0.1, energy: 0.2, matter: 0.1 },
  },
  {
    id: 'kindness',
    name: 'مهربانی و کمک',
    icon: '🤝',
    color: '#ff9d9d',
    weights: { knowledge: 0.1, life: 0.5, energy: 0.15, matter: 0.25 },
  },
  {
    id: 'health',
    name: 'سلامت و تناسب',
    icon: '🏃',
    color: '#4fe3a8',
    weights: { knowledge: 0.05, life: 0.35, energy: 0.45, matter: 0.15 },
  },
  {
    id: 'art',
    name: 'خلاقیت و هنر',
    icon: '🎨',
    color: '#e79bff',
    weights: { knowledge: 0.3, life: 0.35, energy: 0.15, matter: 0.2 },
  },
  {
    id: 'environment',
    name: 'محیط زیست',
    icon: '🌿',
    color: '#7ee787',
    weights: { knowledge: 0.15, life: 0.3, energy: 0.15, matter: 0.4 },
  },
  {
    id: 'responsibility',
    name: 'نظم و مسئولیت',
    icon: '🛠️',
    color: '#ffcf70',
    weights: { knowledge: 0.15, life: 0.2, energy: 0.3, matter: 0.35 },
  },
];

const CUSTOM_COLORS = ['#7cc8ff', '#ffb07c', '#9ef0c0', '#f6a6ff', '#ffe08a', '#8fd3ff'];

export function allCategories(data: AppData): Category[] {
  return [...CATEGORIES, ...data.customCategories];
}

export function categoryOf(data: AppData, id: string): Category {
  return allCategories(data).find((c) => c.id === id) ?? CATEGORIES[0];
}

export function makeCustomCategory(name: string, index: number): Category {
  const slug = `custom-${Date.now().toString(36)}-${index}`;
  return {
    id: slug,
    name: name.trim().slice(0, 30),
    icon: '✧',
    color: CUSTOM_COLORS[index % CUSTOM_COLORS.length],
    weights: { knowledge: 0.25, life: 0.25, energy: 0.25, matter: 0.25 },
    custom: true,
  };
}

export const IMPORTANCE_LABELS: Record<Importance, string> = {
  1: 'خیلی کم',
  2: 'کم',
  3: 'متوسط',
  4: 'زیاد',
  5: 'خیلی زیاد',
};

/* ---------- سطح ---------- */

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

/* ---------- شاخه‌های توسعه ---------- */

export type DevEffect = '0' | '1' | '2' | '3' | '4';

export interface BranchInfo {
  id: BranchId;
  name: string;
  icon: string;
  color: string;
  description: string;
  /** هزینهٔ پایه هر سطح */
  baseCost: Resources;
  /** نام سازه‌ها/دستاورد هر سطح (۱ تا ۸) */
  levels: string[];
  /** توضیح کوتاه هر سطح */
  effects: string[];
}

export const MAX_BRANCH_LEVEL = 8;

export const BRANCHES: BranchInfo[] = [
  {
    id: 'nature',
    name: 'طبیعت',
    icon: '🌿',
    color: '#52d98a',
    description: 'پوشش گیاهی، اکوسیستم‌ها، جنگل‌ها و آب‌ها',
    baseCost: { knowledge: 4, life: 8, energy: 5, matter: 8 },
    levels: ['خزه و جلبک', 'علفزار', 'جنگل', 'رودخانه‌ها', 'تالاب و دریاچه', 'جنگل بارانی', 'حیات وحش', 'زیست‌کرهٔ کامل'],
    effects: [
      'نخستین لکه‌های سبز',
      'پوشش سبز گسترده‌تر',
      'درختان و سایه‌ها',
      'آب شیرین جاری',
      'اکوسیستم‌های آبی',
      'جنگل‌های انبوه',
      'گونه‌های متنوع',
      'طبیعت خودکفا',
    ],
  },
  {
    id: 'science',
    name: 'علم',
    icon: '🔬',
    color: '#4db8ff',
    description: 'مراکز پژوهش، آزمایشگاه‌ها و فناوری‌های پیشرفته',
    baseCost: { knowledge: 8, life: 3, energy: 6, matter: 6 },
    levels: ['پایگاه پژوهشی', 'آزمایشگاه', 'رصدخانه', 'مرکز نوآوری', 'آکادمی علوم', 'شبکهٔ دانش', 'فناوری پیشرفته', 'اَبَررایانه'],
    effects: [
      'ثبت نخستین یافته‌ها',
      'آزمایش‌های منظم',
      'رصد آسمان',
      'ایده‌های تازه',
      'آموزش نسل بعد',
      'همکاری علمی',
      'فناوری بومی',
      'محاسبات پیشرفته',
    ],
  },
  {
    id: 'infrastructure',
    name: 'زیرساخت',
    icon: '🏙️',
    color: '#ffb454',
    description: 'شهرها، ساختمان‌ها، انرژی و حمل‌ونقل',
    baseCost: { knowledge: 3, life: 4, energy: 8, matter: 10 },
    levels: ['سرپناه', 'دهکده', 'شهرک', 'شبکهٔ انرژی', 'راه‌ها', 'شهر', 'شبکهٔ حمل‌ونقل', 'مگاشهر'],
    effects: [
      'اولین خانه‌ها',
      'زندگی جمعی',
      'محله‌های منظم',
      'برق سراسری',
      'ارتباط شهرها',
      'شهر پررونق',
      'حمل‌ونقل سریع',
      'تمدن شهری',
    ],
  },
  {
    id: 'exploration',
    name: 'کاوش',
    icon: '🚀',
    color: '#b78bff',
    description: 'سرزمین‌های تازه، رصدخانه‌ها و سفر فضایی',
    baseCost: { knowledge: 7, life: 3, energy: 7, matter: 8 },
    levels: ['رصدخانهٔ کوهستان', 'ایستگاه پژوهش', 'ماهوارهٔ مدار', 'قطب‌نما', 'پایگاه قطب', 'کاوشگر منظومه', 'ایستگاه فضایی', 'ناوگان ستاره‌ای'],
    effects: [
      'دیدن افق‌های دور',
      'پژوهش میدانی',
      'ارتباط از مدار',
      'مسیریابی دقیق',
      'پایگاه دوردست',
      'ارسال کاوشگر',
      'زندگی در مدار',
      'سفر میان ستارگان'],
  },
];

export function branchInfo(id: BranchId): BranchInfo {
  return BRANCHES.find((b) => b.id === id) ?? BRANCHES[0];
}

/** هزینهٔ رسیدن به سطح level (۱ تا ۸) در یک شاخه. */
export function upgradeCost(branch: BranchId, level: number): Resources {
  const b = branchInfo(branch);
  const f = (n: number) => Math.max(1, Math.round(n * level));
  return {
    knowledge: f(b.baseCost.knowledge),
    life: f(b.baseCost.life),
    energy: f(b.baseCost.energy),
    matter: f(b.baseCost.matter),
  };
}

/** کمینهٔ مرحلهٔ تمدن برای ارتقای یک شاخه به سطح داده‌شده. */
export function requiredStageFor(branch: BranchId, level: number): number {
  if (level <= 2) return 1;
  if (level <= 4) return 2;
  if (level <= 6) return 3;
  if (branch === 'exploration' && level >= 7) return 5;
  return 4;
}

export interface UpgradeCheck {
  ok: boolean;
  reason?: string;
  cost: Resources;
  nextLevel: number;
  maxed: boolean;
}

export function checkUpgrade(planet: PlanetState, branch: BranchId, stageIndex: number): UpgradeCheck {
  const current = planet.dev[branch];
  const nextLevel = current + 1;
  const cost = upgradeCost(branch, nextLevel);
  if (current >= MAX_BRANCH_LEVEL) {
    return { ok: false, reason: 'این شاخه به بالاترین سطح رسیده است.', cost: ZERO_RESOURCES, nextLevel: current, maxed: true };
  }
  const needStage = requiredStageFor(branch, nextLevel);
  if (stageIndex < needStage) {
    return { ok: false, reason: `برای سطح ${faNum(nextLevel)} به مرحلهٔ ${faNum(needStage)} تمدن نیاز است.`, cost, nextLevel, maxed: false };
  }
  if (!hasResources(planet.resources, cost)) {
    return { ok: false, reason: 'منابع کافی نداری.', cost, nextLevel, maxed: false };
  }
  return { ok: true, cost, nextLevel, maxed: false };
}

export function totalDev(planet: PlanetState): number {
  return BRANCHES.reduce((s, b) => s + planet.dev[b.id], 0);
}

/* ---------- مراحل تکامل تمدن ---------- */

export interface Stage {
  index: number;
  name: string;
  title: string;
  description: string;
  minXp: number;
  minDev: number;
  /** نیازهای اختصاصی هر شاخه */
  need?: Partial<Record<BranchId, number>>;
  unlocks: string[];
}

export const STAGES: Stage[] = [
  {
    index: 1,
    name: 'سیارهٔ خفته',
    title: 'سکوتی سنگی',
    description: 'جهانی سرد و آرام. نخستین کارهای تو گرما و نور را به آن می‌آورند.',
    minXp: 0,
    minDev: 0,
    unlocks: ['ثبت فعالیت', 'ساخت نخستین سازه‌ها'],
  },
  {
    index: 2,
    name: 'بیداری',
    title: 'نخستین نشانه‌های حیات',
    description: 'سطح سیاره گرم شده و نخستین لکه‌های سبز و سازه‌ها پدید آمده‌اند.',
    minXp: 200,
    minDev: 2,
    unlocks: ['سازه‌های سطح ۲', 'جنگل‌ها و رودخانه‌ها', 'مأموریت‌های سیاره‌ای تازه'],
  },
  {
    index: 3,
    name: 'جهان در حال رشد',
    title: 'شهرها و جنگل‌ها',
    description: 'زندگی در سیاره گسترده شده است؛ شهرها روشن می‌شوند و ابرها می‌بارند.',
    minXp: 600,
    minDev: 6,
    need: { nature: 2 },
    unlocks: ['سازه‌های سطح ۴', 'چراغ‌های شهر در شب', 'رصدخانه‌ها'],
  },
  {
    index: 4,
    name: 'تمدن پیشرفته',
    title: 'دانش، شهر و شبکه',
    description: 'جامعه‌ای سازمان‌یافته با پژوهش، راه و انرژی پایدار شکل گرفته است.',
    minXp: 1500,
    minDev: 14,
    need: { science: 3, infrastructure: 3 },
    unlocks: ['سازه‌های سطح ۶', 'فناوری پیشرفته', 'پایگاه‌های قطب'],
  },
  {
    index: 5,
    name: 'تمدن فضایی',
    title: 'فراتر از آسمان',
    description: 'این جهان اکنون به ستاره‌ها می‌رسد؛ آینهٔ تلاش و کنجکاوی توست.',
    minXp: 3000,
    minDev: 26,
    need: { exploration: 4 },
    unlocks: ['ایستگاه فضایی', 'ناوگان ستاره‌ای', 'کاوشگر منظومه'],
  },
];

export interface StageStatus {
  stage: Stage;
  /** پیشرفت ۰ تا ۱ به سمت مرحلهٔ بعد */
  progress: number;
  next: Stage | null;
  missing: string[];
}

export function stageOf(planet: PlanetState): StageStatus {
  let current = STAGES[0];
  for (const s of STAGES) {
    if (meetsStage(planet, s)) current = s;
  }
  const next = STAGES[current.index] ?? null;
  const missing: string[] = [];
  let progress = 1;
  if (next) {
    const dev = totalDev(planet);
    const parts: number[] = [
      Math.min(1, planet.totalXp / next.minXp),
      Math.min(1, dev / next.minDev),
    ];
    if (planet.totalXp < next.minXp) missing.push(`${faNum(next.minXp - planet.totalXp)} XP بیشتر`);
    if (dev < next.minDev) missing.push(`${faNum(next.minDev - dev)} سطح توسعه`);
    if (next.need) {
      for (const [bid, lv] of Object.entries(next.need) as [BranchId, number][]) {
        parts.push(Math.min(1, planet.dev[bid] / lv));
        if (planet.dev[bid] < lv) {
          missing.push(`سطح ${faNum(lv)} ${branchInfo(bid).name}`);
        }
      }
    }
    progress = Math.min(...parts);
  }
  return { stage: current, progress, next, missing };
}

function meetsStage(planet: PlanetState, s: Stage): boolean {
  if (planet.totalXp < s.minXp) return false;
  if (totalDev(planet) < s.minDev) return false;
  if (s.need) {
    for (const [bid, lv] of Object.entries(s.need) as [BranchId, number][]) {
      if (planet.dev[bid] < lv) return false;
    }
  }
  return true;
}

/** پیشرفت کلی سیاره (۰ تا ۱) برای ظاهر سه‌بعدی */
export function evolutionOf(planet: PlanetState): number {
  const xpPart = Math.min(1, planet.totalXp / 3000) * 0.45;
  const devPart = (totalDev(planet) / (MAX_BRANCH_LEVEL * 4)) * 0.55;
  return Math.max(0, Math.min(1, xpPart + devPart));
}

/* ---------- مأموریت‌ها ---------- */

export interface Reward {
  xp: number;
  resources: Partial<Resources>;
}

export type DailyMissionType = 'minutes' | 'count' | 'category' | 'importance' | 'completed';

export interface DailyMissionTemplate {
  id: string;
  icon: string;
  title: string;
  type: DailyMissionType;
  target: number;
  category?: string;
  reward: Reward;
}

const DAILY_TEMPLATES: DailyMissionTemplate[] = [
  { id: 'min30', icon: '⏱️', title: 'نیم‌ساعت حرکت', type: 'minutes', target: 30, reward: { xp: 30, resources: { energy: 4, life: 2 } } },
  { id: 'min60', icon: '🌠', title: 'یک ساعت برای خودت', type: 'minutes', target: 60, reward: { xp: 45, resources: { energy: 5, life: 3 } } },
  { id: 'count3', icon: '🧭', title: 'سه قدم در روز', type: 'count', target: 3, reward: { xp: 30, resources: { life: 3, matter: 3 } } },
  { id: 'learn1', icon: '📚', title: 'یک درس تازه', type: 'category', target: 1, category: 'learn', reward: { xp: 25, resources: { knowledge: 5 } } },
  { id: 'kind1', icon: '🤝', title: 'دست مهربان', type: 'category', target: 1, category: 'kindness', reward: { xp: 25, resources: { life: 5 } } },
  { id: 'health1', icon: '🏃', title: 'به بدن برس', type: 'category', target: 1, category: 'health', reward: { xp: 25, resources: { energy: 5 } } },
  { id: 'art1', icon: '🎨', title: 'جرقهٔ خلاقیت', type: 'category', target: 1, category: 'art', reward: { xp: 25, resources: { life: 2, knowledge: 3 } } },
  { id: 'env1', icon: '🌿', title: 'مهربانی با زمین', type: 'category', target: 1, category: 'environment', reward: { xp: 25, resources: { matter: 5 } } },
  { id: 'resp1', icon: '🛠️', title: 'یک قدم سازنده', type: 'category', target: 1, category: 'responsibility', reward: { xp: 25, resources: { matter: 3, energy: 2 } } },
  { id: 'important', icon: '💎', title: 'کار مهم', type: 'importance', target: 1, reward: { xp: 35, resources: { knowledge: 2, life: 2, energy: 2, matter: 2 } } },
];

export interface Mission {
  key: string;
  icon: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  done: boolean;
  claimed: boolean;
  reward: Reward;
  deadline?: string;
}

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dailyMissions(data: AppData, date: string): Mission[] {
  const acts = data.activities.filter((a) => a.date === date && a.completed);
  const seed = seedOf(date);
  const pool = [...DAILY_TEMPLATES];
  const picked: DailyMissionTemplate[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = (seed >>> (i * 7)) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  picked.sort((a, b) => DAILY_TEMPLATES.indexOf(a) - DAILY_TEMPLATES.indexOf(b));
  return picked.map((tpl) => {
    let progress = 0;
    if (tpl.type === 'minutes') progress = acts.reduce((s, a) => s + a.minutes, 0);
    else if (tpl.type === 'count') progress = acts.length;
    else if (tpl.type === 'completed') progress = acts.length;
    else if (tpl.type === 'category') progress = acts.filter((a) => a.category === tpl.category).length;
    else progress = acts.filter((a) => a.importance >= 4).length;
    const key = `${date}|${tpl.id}`;
    const p = Math.min(progress, tpl.target);
    return {
      key,
      icon: tpl.icon,
      title: tpl.title,
      description: missionDescription(tpl, data),
      progress: p,
      target: tpl.target,
      done: progress >= tpl.target,
      claimed: data.planet.missionsDone.includes(key),
      reward: tpl.reward,
      deadline: date,
    };
  });
}

function missionDescription(tpl: DailyMissionTemplate, data: AppData): string {
  if (tpl.type === 'minutes') return `دست‌کم ${faNum(tpl.target)} دقیقه فعالیت کامل ثبت کن.`;
  if (tpl.type === 'count') return `${faNum(tpl.target)} فعالیت کامل در روز ثبت کن.`;
  if (tpl.type === 'category') return `یک فعالیت کامل در دستهٔ «${categoryOf(data, tpl.category ?? '').name}» ثبت کن.`;
  return 'یک فعالیت مهم (اهمیت ۴ یا ۵) کامل ثبت کن.';
}

export function personalMissionProgress(data: AppData, id: string): number {
  const m = data.personalMissions.find((x) => x.id === id);
  if (!m) return 0;
  const start = m.createdAt.slice(0, 10);
  const acts = data.activities.filter(
    (a) =>
      a.completed &&
      a.date >= start &&
      (!m.deadline || a.date <= m.deadline) &&
      (m.category === 'any' || a.category === m.category),
  );
  const value = m.metric === 'minutes' ? acts.reduce((s, a) => s + a.minutes, 0) : acts.length;
  return Math.min(value, m.target);
}

export function personalMissions(data: AppData): Mission[] {
  return data.personalMissions.map((m) => {
    const progress = personalMissionProgress(data, m.id);
    return {
      key: `personal|${m.id}`,
      icon: '🎯',
      title: m.title,
      description: m.description || 'هدف شخصی تو',
      progress,
      target: m.target,
      done: progress >= m.target,
      claimed: m.claimed,
      reward: personalReward(m.target, m.metric),
      deadline: m.deadline,
    };
  });
}

export function personalReward(target: number, metric: 'count' | 'minutes'): Reward {
  const eff = metric === 'minutes' ? Math.min(target, 300) / 2 : target * 20;
  const xp = Math.max(30, Math.round(20 + eff * 0.8));
  return { xp, resources: { knowledge: 3, life: 3, energy: 3, matter: 3 } };
}

/** مأموریت‌های سیاره‌ای: هدف‌های بعدی توسعه که مستقیم به تمدن کمک می‌کنند. */
export function planetaryMissions(planet: PlanetState): Mission[] {
  const list: Mission[] = [];
  for (const b of BRANCHES) {
    const cur = planet.dev[b.id];
    if (cur >= MAX_BRANCH_LEVEL) continue;
    const target = cur + 1;
    const key = `planet|${b.id}|${target}`;
    list.push({
      key,
      icon: b.icon,
      title: `${b.name} را به سطح ${faNum(target)} برسان`,
      description: `سازهٔ «${b.levels[target - 1]}» را در شاخهٔ ${b.name} بساز.`,
      progress: cur,
      target,
      done: true,
      claimed: planet.missionsDone.includes(key),
      reward: { xp: 20 + target * 10, resources: {} },
    });
  }
  return list.slice(0, 3);
}

export function missionReward(key: string, data: AppData): Reward {
  if (key.startsWith('planet|')) {
    const parts = key.split('|');
    const target = Number(parts[2]) || 1;
    return { xp: 20 + target * 10, resources: { matter: target, energy: Math.min(3, target) } };
  }
  if (key.startsWith('personal|')) {
    const m = data.personalMissions.find((x) => `personal|${x.id}` === key);
    return m ? personalReward(m.target, m.metric) : { xp: 30, resources: {} };
  }
  const id = key.split('|')[1];
  const tpl = DAILY_TEMPLATES.find((t) => t.id === id);
  return tpl ? tpl.reward : { xp: 20, resources: {} };
}

/* ---------- آمار و تحلیل ---------- */

export interface DaySummary {
  activities: Activity[];
  completed: Activity[];
  pending: Activity[];
  minutes: number;
  xp: number;
  resources: Resources;
}

export function summarizeDay(activities: Activity[], date: string): DaySummary {
  const acts = activities.filter((a) => a.date === date).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  const completed = acts.filter((a) => a.completed);
  const res: Resources = { ...ZERO_RESOURCES };
  let minutes = 0;
  let xp = 0;
  for (const a of completed) {
    xp += a.xp;
    minutes += a.minutes;
    for (const id of RESOURCE_IDS) res[id] += a.resources[id];
  }
  return { activities: acts, completed, pending: acts.filter((a) => !a.completed), minutes, xp, resources: res };
}

export function activeStreak(activities: Activity[], today = todayKey()): number {
  const days = new Set(activities.filter((a) => a.completed).map((a) => a.date));
  let cursor = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function rangeSummary(activities: Activity[], dates: string[]): { minutes: number; xp: number; completed: number; activeDays: number } {
  const set = new Set(dates);
  const acts = activities.filter((a) => a.completed && set.has(a.date));
  const days = new Set(acts.map((a) => a.date));
  return {
    minutes: acts.reduce((s, a) => s + a.minutes, 0),
    xp: acts.reduce((s, a) => s + a.xp, 0),
    completed: acts.length,
    activeDays: days.size,
  };
}

export function lastNDates(today: string, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(today, -i));
  return out;
}

/** خلاصهٔ کوتاه وضعیت سیاره برای نمایش */
export function stageProgressText(status: StageStatus): string {
  if (!status.next) return 'به بالاترین مرحله رسیده‌ای';
  return status.missing.length > 0 ? `برای «${status.next.name}»: ${status.missing.join('، ')}` : 'آمادهٔ مرحلهٔ بعد';
}

export { formatMinutes };
