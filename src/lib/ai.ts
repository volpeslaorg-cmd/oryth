import type { Activity, AppData, Category, Importance, ResourceId, TimeMode } from '../types';
import { allCategories, categoryOf, BRANCHES, RESOURCE_IDS, activeStreak, dailyMissions, levelInfo, stageOf, summarizeDay, totalDev } from './game';
import { addDays, faNum, formatMinutes, minutesBetween, todayKey } from './date';

/* ============================================================
   همراه هوشمند ORYTH
   - حالت محلی: تحلیل قاعده‌محور روی داده‌های خود کاربر، بدون اینترنت.
   - حالت سرویس: اگر کاربر کلید سرویس سازگار با OpenAI را وارد کند،
     پاسخ‌ها از آن سرویس می‌آید و در صورت خطا به حالت محلی برمی‌گردیم.
   هوش مصنوعی هیچ‌وقت XP یا منبع تعیین نمی‌کند؛ فقط تحلیل و پیشنهاد می‌دهد.
   ============================================================ */

export interface ActivityDraft {
  title: string;
  category: string;
  date: string;
  minutes: number;
  timeMode: TimeMode;
  startTime?: string;
  endTime?: string;
  importance: Importance;
  note?: string;
  completed: boolean;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  learn: ['مطالعه', 'کتاب', 'درس', 'یادگیری', 'زبان', 'کلاس', 'آموزش', 'تمرین', 'مقاله', 'پژوهش', 'تحقیق', 'جزوه', 'امتحان', 'study', 'read', 'learn', 'course'],
  kindness: ['کمک', 'مهربانی', 'دوست', 'خانواده', 'هدیه', 'دلداری', 'کمک کردن', 'بخشش', 'حمایت', 'visit', 'help', 'kind', 'donate', 'صدقه', 'احترام'],
  health: ['ورزش', 'پیاده', 'دویدن', 'باشگاه', 'تمرین', 'خواب', 'سلامت', 'غذا', 'آب', 'یوگا', 'مدیتیشن', 'شنا', 'run', 'walk', 'gym', 'sleep', 'مدیتیشن'],
  art: ['نوشتن', 'نقاشی', 'طراحی', 'موسیقی', 'ساز', 'شعر', 'داستان', 'عکس', 'فیلم', 'خلاقیت', 'ساخت', 'draw', 'write', 'music', 'design'],
  environment: ['طبیعت', 'محیط', 'بازیافت', 'زباله', 'درخت', 'کاشت', 'تمیز', 'آب', 'انرژی', 'باغ', 'گیاه', 'recycle', 'plant', 'چمن'],
  responsibility: ['کار', 'پروژه', 'نظم', 'تمیز کردن', 'مرتب', 'برنامه', 'جلسه', 'مسئولیت', 'پرداخت', 'حساب', 'work', 'plan', 'clean', 'کد', 'اداری'],
};

const IMPORTANCE_HIGH = ['خیلی مهم', 'مهم', 'ضروری', 'فوری', 'حیاتی'];
const IMPORTANCE_LOW = ['کوچک', 'سبک', 'کوتاه', 'ساده'];

const PERSIAN_DIGITS: Record<string, string> = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

export function normalizeDigits(text: string): string {
  return text.replace(/[۰-۹]/g, (d) => PERSIAN_DIGITS[d] ?? d).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** تبدیل متن آزاد کاربر به پیش‌نویس فعالیت. فقط پیشنهاد است؛ کاربر تأیید می‌کند. */
export function parseActivityText(text: string, data: AppData): ActivityDraft {
  const raw = text.trim();
  const normalized = normalizeDigits(raw);
  const lower = normalized.toLowerCase();
  let category = 'learn';
  let best = 0;
  for (const c of allCategories(data)) {
    const words = CATEGORY_KEYWORDS[c.id] ?? [];
    const score = words.reduce((s, w) => s + (lower.includes(w) ? 1 : 0), 0);
    if (score > best) {
      best = score;
      category = c.id;
    }
  }

  let minutes = 0;
  const hourMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:ساعت|ساعته|hour|h\b)/i);
  const minMatch = normalized.match(/(\d+)\s*(?:دقیقه|دقيقه|min|m\b)/i);
  if (hourMatch) minutes += Math.round(parseFloat(hourMatch[1]) * 60);
  if (minMatch) minutes += parseInt(minMatch[1], 10);

  let startTime: string | undefined;
  let endTime: string | undefined;
  const range = normalized.match(/(\d{1,2})[:.](\d{2})\s*(?:تا|-|الی)\s*(\d{1,2})[:.](\d{2})/);
  if (range) {
    const pad = (n: string) => n.padStart(2, '0');
    startTime = `${pad(range[1])}:${range[2]}`;
    endTime = `${pad(range[3])}:${range[4]}`;
    if (minutes <= 0) minutes = minutesBetween(startTime, endTime);
  }

  const timeMode: TimeMode = startTime ? 'manual' : minutes > 0 ? 'timer' : 'none';
  let importance: Importance = 3;
  if (IMPORTANCE_HIGH.some((w) => lower.includes(w))) importance = 4;
  if (IMPORTANCE_LOW.some((w) => lower.includes(w))) importance = 2;

  // عنوان: متن تمیزشده بدون عبارت‌های زمان
  const NUM = '[0-9۰-۹٠-٩]';
  let title = raw
    .replace(new RegExp(`(${NUM}+(?:[.,]${NUM}+)?\\s*(?:ساعت|ساعته|دقیقه|hour|min))`, 'gi'), '')
    .replace(new RegExp(`(${NUM}{1,2}[:.]${NUM}{2}\\s*(?:تا|-|الی)\\s*${NUM}{1,2}[:.]${NUM}{2})`, 'g'), '')
    .replace(/^(امروز|دیروز|فردا)\s*/u, '')
    .replace(/[،,.]+\s*$/, '')
    .trim();
  if (!title) title = raw.slice(0, 60);

  return {
    title: title.slice(0, 80),
    category,
    date: todayKey(),
    minutes,
    timeMode,
    startTime,
    endTime,
    importance,
    completed: true,
  };
}

export interface Insight {
  icon: string;
  title: string;
  text: string;
}

/** تحلیل الگوها از روی فعالیت‌ها. */
export function buildInsights(data: AppData, today = todayKey()): Insight[] {
  const out: Insight[] = [];
  const acts = data.activities.filter((a) => a.completed);
  const week = acts.filter((a) => a.date >= addDays(today, -6));
  const day = summarizeDay(data.activities, today);
  const streak = activeStreak(data.activities, today);
  const planet = data.planet;

  if (acts.length === 0) {
    out.push({
      icon: '🌱',
      title: 'شروع سفر',
      text: 'هنوز فعالیتی ثبت نکرده‌ای. یک کار کوچک امروز ثبت کن تا سیاره‌ات گرم شود.',
    });
    return out;
  }

  // پرتکرارترین دستهٔ هفته
  const catMinutes = new Map<string, number>();
  for (const a of week) catMinutes.set(a.category, (catMinutes.get(a.category) ?? 0) + Math.max(a.minutes, 10));
  let topCat = '';
  let topVal = 0;
  for (const [c, v] of catMinutes) {
    if (v > topVal) {
      topVal = v;
      topCat = c;
    }
  }
  if (topCat) {
    out.push({
      icon: categoryOf(data, topCat).icon,
      title: 'تمرکز این هفته',
      text: `بیشترین وقتت را صرف «${categoryOf(data, topCat).name}» کرده‌ای. اگر دسته‌ای هست که از آن جا مانده، فردا برایش وقت بگذار.`,
    });
  }

  // دسته‌های غایب در هفته
  const present = new Set(week.map((a) => a.category));
  const missing = allCategories(data).filter((c) => !present.has(c.id));
  if (missing.length >= 2 && week.length >= 2) {
    out.push({
      icon: '⚖️',
      title: 'تعادل رشد',
      text: `در ۷ روز اخیر از «${missing[0].name}»${missing[1] ? ` و «${missing[1].name}»` : ''} خبری نبوده. یک کار کوچک در یکی از این‌ها تعادل را بهتر می‌کند.`,
    });
  }

  // عادت پیوسته
  if (streak >= 3) {
    out.push({
      icon: '🔥',
      title: `${faNum(streak)} روز پیوسته`,
      text: 'ریتم خوبی داری. پیوستگی مهم‌تر از شدت است؛ حتی یک فعالیت کوتاه امروز زنجیره را نگه می‌دارد.',
    });
  } else if (week.length > 0) {
    out.push({
      icon: '📈',
      title: 'زنجیرهٔ فعالیت',
      text: 'اگر هر روز حتی یک فعالیت کوتاه ثبت کنی، انرژی سیاره پایدارتر می‌شود.',
    });
  }

  // توسعهٔ سیاره در برابر منابع
  const dev = totalDev(planet);
  if (dev === 0 && planet.resources.knowledge + planet.resources.life + planet.resources.energy + planet.resources.matter >= 20) {
    out.push({
      icon: '🏗️',
      title: 'منابع بی‌استفاده',
      text: 'منابع کافی برای ساخت نخستین سازه داری. در بخش «توسعه» یکی از شاخه‌ها را ارتقا بده تا سیاره‌ات شکل بگیرد.',
    });
  } else if (dev > 0) {
    const low = BRANCHES.map((b) => ({ b, lv: planet.dev[b.id] })).sort((a, b) => a.lv - b.lv)[0];
    if (low.lv <= 1) {
      out.push({
        icon: low.b.icon,
        title: `شاخهٔ ${low.b.name}`,
        text: `شاخهٔ «${low.b.name}» عقب‌تر است. ارتقای آن ظاهر سیاره و مرحلهٔ تمدن را جلو می‌برد.`,
      });
    }
  }

  // خستگی / تعادل روز
  if (day.completed.length >= 4 && day.minutes >= 180) {
    out.push({
      icon: '🌙',
      title: 'روز پرمشغله',
      text: 'امروز زیاد فعالیت کردی. کمی استراحت هم بخشی از رشد است.',
    });
  }

  const level = levelInfo(planet.totalXp);
  const stage = stageOf(planet);
  out.push({
    icon: '🪐',
    title: `سطح ${faNum(level.level)} · ${stage.stage.name}`,
    text: stage.next
      ? `برای رسیدن به «${stage.next.name}» به ${stage.missing.join('، ')} نیاز داری.`
      : 'سیاره‌ات به بالاترین مرحله رسیده است؛ حالا وقت لذت بردن از دنیایی است که ساخته‌ای.',
  });
  return out.slice(0, 5);
}

/** پیام کوتاه همراه برای کارت خانه. */
export function companionMessage(data: AppData, today = todayKey()): string {
  const day = summarizeDay(data.activities, today);
  const insights = buildInsights(data, today);
  if (day.completed.length === 0) {
    if (insights[0]?.text) return insights[0].text;
    return 'امروز هنوز چیزی ثبت نکرده‌ای. یک کار کوچک هم کافی است تا سیاره‌ات جان بگیرد.';
  }
  if (day.completed.length >= 3 || day.minutes >= 90) {
    return `امروز ${faNum(day.completed.length)} فعالیت با ${formatMinutes(day.minutes)} ثبت کردی. سیاره‌ات امشب روشن‌تر می‌درخشد.`;
  }
  return `امروز ${formatMinutes(day.minutes)} برای رشدت وقت گذاشتی. یک قدم کوچک دیگر هم می‌توانی اضافه کنی.`;
}

/** پاسخ حالت محلی به پیام کاربر. */
export function localReply(message: string, data: AppData, today = todayKey()): string {
  const text = normalizeDigits(message.trim());
  const day = summarizeDay(data.activities, today);
  const lower = text.toLowerCase();

  if (/سلام|درود|وقت بخیر|hi|hello/.test(lower)) {
    return `سلام! من همراه ORYTH هستم. امروز ${faNum(day.completed.length)} فعالیت ثبت کرده‌ای. از من می‌توانی خلاصهٔ روز، تحلیل الگوها یا پیشنهاد مأموریت بخواهی.`;
  }
  if (/خلاصه|گزارش|امروز/.test(lower)) {
    if (day.completed.length === 0) return 'امروز هنوز فعالیتی ثبت نشده. یک کار کوچک را همین حالا ثبت کن تا سیاره گرم شود.';
    const resText = RESOURCE_IDS.map((id) => `${faNum(day.resources[id])}`).join(' / ');
    return `خلاصهٔ امروز: ${faNum(day.completed.length)} فعالیت کامل، ${formatMinutes(day.minutes)}، ${faNum(day.xp)} XP. منابع امروز (دانش/زندگی/انرژی/ماده): ${resText}.`;
  }
  if (/مأموریت|ماموریت|هدف/.test(lower)) {
    const ms = dailyMissions(data, today);
    const nextMs = ms.find((m) => !m.done);
    if (nextMs) return `مأموریت پیشنهادی: «${nextMs.title}» — ${nextMs.description} (${faNum(nextMs.progress)} از ${faNum(nextMs.target)}).`;
    return 'مأموریت‌های امروز را کامل کرده‌ای. یک هدف شخصی تازه در بخش مأموریت‌ها بساز.';
  }
  if (/سیاره|تمدن|مرحله|توسعه/.test(lower)) {
    const stage = stageOf(data.planet);
    const next = stage.next;
    return next
      ? `سیارهٔ تو در مرحلهٔ «${stage.stage.name}» است. برای «${next.name}» به ${stage.missing.join('، ')} نیاز داری.`
      : 'سیارهٔ تو به مرحلهٔ «تمدن فضایی» رسیده است.';
  }
  if (/انگیزه|خسته|بی‌انگیزه|ناراحت|سخت/.test(lower)) {
    const streak = activeStreak(data.activities, today);
    return streak > 0
      ? `${faNum(streak)} روز است که پیوسته پیش می‌روی. روزهای سخت هم بخشی از مسیرند؛ امروز فقط یک کار کوچک انجام بده.`
      : 'روزهای بی‌انگیزه طبیعی‌اند. یک فعالیت ۵ دقیقه‌ای انتخاب کن؛ شروع کردن از خود کار ساده‌تر است.';
  }
  if (/یادت باشه|به خاطر بسپار|یادداشت کن/.test(lower)) {
    return 'این جمله را در بخش «حافظهٔ همراه» ذخیره کن تا در تحلیل‌های بعدی از آن استفاده کنم.';
  }
  const insights = buildInsights(data, today);
  const picked = insights[Math.floor(text.length) % Math.max(1, insights.length)];
  return picked ? `${picked.title}: ${picked.text}` : 'من اینجا هستم تا actividad‌هایت را تحلیل کنم و پیشنهاد بدهم.';
}

export async function cloudReply(
  message: string,
  data: AppData,
  history: { role: 'user' | 'assistant'; content: string }[],
  today = todayKey(),
): Promise<string> {
  const ai = data.ai;
  const day = summarizeDay(data.activities, today);
  const stage = stageOf(data.planet);
  const level = levelInfo(data.planet.totalXp);
  const memories = data.memories.map((m) => `- ${m.text}`).join('\n') || '- (خالی)';
  const system = `تو همراه مهربان و واقع‌بین اپلیکیشن ORYTH هستی. کاربر فارسی صحبت می‌کند و فارسی پاسخ بده.
داده‌های امروز: ${day.completed.length} فعالیت کامل، ${day.minutes} دقیقه، ${day.xp} XP.
سطح ${level.level}، مرحلهٔ تمدن «${stage.stage.name}»، مجموع XP ${data.planet.totalXp}.
منابع: دانش ${data.planet.resources.knowledge}، زندگی ${data.planet.resources.life}، انرژی ${data.planet.resources.energy}، ماده ${data.planet.resources.matter}.
توسعه: طبیعت ${data.planet.dev.nature}، علم ${data.planet.dev.science}، زیرساخت ${data.planet.dev.infrastructure}، کاوش ${data.planet.dev.exploration}.
حافظهٔ کاربر:
${memories}
کوتاه، صمیمی و کاربردی پاسخ بده. هیچ‌وقت عدد XP یا پاداش تعیین نکن؛ موتور امتیازدهی این کار را می‌کند.`;
  const res = await fetch(ai.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ai.apiKey}` },
    body: JSON.stringify({
      model: ai.model,
      messages: [{ role: 'system', content: system }, ...history.slice(-8), { role: 'user', content: message }],
      temperature: 0.7,
      max_tokens: 400,
    }),
  });
  if (!res.ok) throw new Error(`AI service error ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('Empty AI response');
  return content;
}

export function isCloudConfigured(data: AppData): boolean {
  return data.ai.provider === 'openai' && data.ai.apiKey.trim().length > 0 && data.ai.endpoint.trim().length > 0;
}

export function activityTimeText(a: Activity): string {
  if (a.startTime && a.endTime) return `${a.startTime} تا ${a.endTime}`;
  if (a.minutes > 0) return formatMinutes(a.minutes);
  return 'بدون زمان';
}

export { allCategories, categoryOf };
export type { Category, ResourceId };
