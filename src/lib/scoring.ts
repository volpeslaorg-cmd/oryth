import type { Category, Importance, Resources } from '../types';

/* ============================================================
   موتور امتیازدهی — قطعی و شفاف
   همهٔ پاداش‌ها فقط از این قواعد محاسبه می‌شوند؛ هوش مصنوعی
   هیچ‌وقت مستقیماً XP یا منبع تعیین نمی‌کند.
   ============================================================ */

export const ZERO_RESOURCES: Resources = { knowledge: 0, life: 0, energy: 0, matter: 0 };

/** مدت مؤثر: زمان بیش از ۴ ساعت شمرده نمی‌شود. اگر زمان ثبت نشده باشد ۱۵ دقیقه فرض می‌شود. */
export const DEFAULT_MINUTES = 15;
export const MAX_MINUTES = 240;

export function effectiveMinutes(minutes: number): number {
  const n = Number.isFinite(minutes) ? Math.round(minutes) : 0;
  if (n <= 0) return DEFAULT_MINUTES;
  return Math.max(5, Math.min(MAX_MINUTES, n));
}

/** XP پایه: زمان + ۱۲، ضرب در ضریب اهمیت (۰٫۸ تا ۱٫۶). حداقل ۵. */
export function calcXp(minutes: number, importance: Importance): number {
  const eff = effectiveMinutes(minutes);
  const multiplier = 0.6 + importance * 0.2;
  return Math.max(2, Math.round((eff * 0.25 + 4) * multiplier));
}

/** پاداش منابع: ۷۰٪ XP به نسبت وزن‌های دسته بین چهار منبع پخش می‌شود. */
export function calcResources(xp: number, weights: Resources): Resources {
  const pool = Math.round(xp * 0.7);
  const out: Resources = { knowledge: 0, life: 0, energy: 0, matter: 0 };
  const ids = Object.keys(out) as (keyof Resources)[];
  let sum = 0;
  for (const id of ids) {
    out[id] = Math.floor(pool * weights[id]);
    sum += out[id];
  }
  // باقیمانده به منبعی می‌رسد که بیشترین وزن را دارد
  let primary: keyof Resources = 'knowledge';
  for (const id of ids) if (weights[id] > weights[primary]) primary = id;
  out[primary] += Math.max(0, pool - sum);
  return out;
}

export interface ActivityRewardInput {
  minutes: number;
  importance: Importance;
  completed: boolean;
  weights: Resources;
}

export interface RewardResult {
  xp: number;
  resources: Resources;
}

/** محاسبهٔ کامل پاداش یک فعالیت. فعالیتِ ناتمام پاداشی ندارد. */
export function scoreActivity(input: ActivityRewardInput): RewardResult {
  if (!input.completed) return { xp: 0, resources: { ...ZERO_RESOURCES } };
  const xp = calcXp(input.minutes, input.importance);
  return { xp, resources: calcResources(xp, input.weights) };
}

export function addResources(a: Resources, b: Resources): Resources {
  return {
    knowledge: a.knowledge + b.knowledge,
    life: a.life + b.life,
    energy: a.energy + b.energy,
    matter: a.matter + b.matter,
  };
}

export function subResources(a: Resources, b: Resources): Resources {
  return {
    knowledge: a.knowledge - b.knowledge,
    life: a.life - b.life,
    energy: a.energy - b.energy,
    matter: a.matter - b.matter,
  };
}

export function clampResources(a: Resources): Resources {
  return {
    knowledge: Math.max(0, a.knowledge),
    life: Math.max(0, a.life),
    energy: Math.max(0, a.energy),
    matter: Math.max(0, a.matter),
  };
}

export function hasResources(have: Resources, need: Resources): boolean {
  return (
    have.knowledge >= need.knowledge &&
    have.life >= need.life &&
    have.energy >= need.energy &&
    have.matter >= need.matter
  );
}

/** وزن دسته برای محاسبهٔ پاداش */
export function categoryWeights(category: Category | undefined, fallback: Resources): Resources {
  return category ? category.weights : fallback;
}
