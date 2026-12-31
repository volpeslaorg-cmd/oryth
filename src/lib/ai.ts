import type { Activity, AiSettings, AppData, Category, Importance, Lang, ResourceId, TimeMode } from '../types';
import {
  allCategories,
  categoryOf,
  catName,
  BRANCHES,
  MAX_BRANCH_LEVEL,
  RESOURCE_IDS,
  activeStreak,
  branchName,
  dailyMissions,
  formatGap,
  growthGap,
  langOf,
  levelInfo,
  personalMissions,
  stageOf,
  summarizeDay,
  totalDev,
} from './game';
import { addDays, fmtMinutes, minutesBetween, num, todayKey } from './date';
import { translate, type TKey } from './i18n';

/* ============================================================
   همراه هوشمند ORYTH — معماری ارائه‌دهندهٔ قابل تنظیم

   - localProvider: تحلیل قاعده‌محور روی داده‌های واقعی کاربر، بدون اینترنت.
   - openAICompatibleProvider: سرویس سازگار با OpenAI.
       * via = direct: کلید کاربر روی دستگاه می‌ماند و درخواست مستقیم می‌رود.
       * via = proxy : فقط نشانی سرور واسط ذخیره می‌شود؛ کلید سمت سرور می‌ماند.
   - در نبود تنظیمات معتبر، همیشه حالت محلی استفاده می‌شود.
   - هوش مصنوعی هیچ‌وقت XP یا منبع تعیین نمی‌کند؛ فقط تحلیل و پیشنهاد می‌دهد.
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
  learn: ['مطالعه', 'کتاب', 'درس', 'یادگیری', 'زبان', 'کلاس', 'آموزش', 'مقاله', 'پژوهش', 'تحقیق', 'جزوه', 'امتحان', 'study', 'studied', 'read', 'reading', 'learn', 'learned', 'course', 'book', 'lesson', 'class'],
  kindness: ['کمک', 'مهربانی', 'دوست', 'خانواده', 'هدیه', 'دلداری', 'بخشش', 'حمایت', 'صدقه', 'احترام', 'کمک کردن', 'help', 'helped', 'kind', 'donate', 'donated', 'gift', 'family', 'friend', 'support', 'volunteer'],
  health: ['ورزش', 'پیاده', 'دویدن', 'باشگاه', 'خواب', 'سلامت', 'غذا', 'آب', 'یوگا', 'مدیتیشن', 'شنا', 'run', 'ran', 'walk', 'walked', 'gym', 'sleep', 'slept', 'exercise', 'workout', 'yoga', 'swim', 'meditation', 'water', 'healthy'],
  art: ['نوشتن', 'نقاشی', 'طراحی', 'موسیقی', 'ساز', 'شعر', 'داستان', 'عکس', 'فیلم', 'خلاقیت', 'draw', 'drawing', 'write', 'wrote', 'writing', 'music', 'design', 'paint', 'painting', 'photo', 'poem', 'story'],
  environment: ['طبیعت', 'محیط', 'بازیافت', 'زباله', 'درخت', 'کاشت', 'تمیز', 'انرژی', 'باغ', 'گیاه', 'چمن', 'recycle', 'recycled', 'plant', 'planted', 'tree', 'nature', 'garden', 'cleanup', 'environment'],
  responsibility: ['کار', 'پروژه', 'نظم', 'تمیز کردن', 'مرتب', 'برنامه', 'جلسه', 'مسئولیت', 'پرداخت', 'حساب', 'اداری', 'work', 'project', 'plan', 'meeting', 'clean', 'cleaned', 'code', 'coding', 'office', 'responsible', 'discipline', 'chores'],
};

const IMPORTANCE_HIGH = ['خیلی مهم', 'مهم', 'ضروری', 'فوری', 'حیاتی', 'important', 'urgent', 'critical', 'essential', 'very important'];
const IMPORTANCE_LOW = ['کوچک', 'سبک', 'کوتاه', 'ساده', 'small', 'light', 'short', 'simple', 'easy'];

const PERSIAN_DIGITS: Record<string, string> = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

export function normalizeDigits(text: string): string {
  return text.replace(/[۰-۹]/g, (d) => PERSIAN_DIGITS[d] ?? d).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** تبدیل متن آزاد کاربر به پیش‌نویس فعالیت. فقط پیشنهاد است؛ کاربر تأیید می‌کند. */
export function parseActivityText(text: string, data: AppData, today = todayKey()): ActivityDraft {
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
  const hourMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:ساعت|ساعته|hours?|hrs?|h\b)/i);
  const minMatch = normalized.match(/(\d+)\s*(?:دقیقه|دقيقه|minutes?|mins?|m\b)/i);
  if (hourMatch) minutes += Math.round(parseFloat(hourMatch[1].replace(',', '.')) * 60);
  if (minMatch) minutes += parseInt(minMatch[1], 10);

  let startTime: string | undefined;
  let endTime: string | undefined;
  const range = normalized.match(/(\d{1,2})[:.](\d{2})\s*(?:تا|-|الی|to|–|—)\s*(\d{1,2})[:.](\d{2})/i);
  if (range) {
    const pad = (n: string) => n.padStart(2, '0');
    const sh = Number(range[1]);
    const sm = Number(range[2]);
    const eh = Number(range[3]);
    const em = Number(range[4]);
    if (sh <= 23 && eh <= 23 && sm <= 59 && em <= 59) {
      startTime = `${pad(range[1])}:${range[2]}`;
      endTime = `${pad(range[3])}:${range[4]}`;
      if (minutes <= 0) minutes = minutesBetween(startTime, endTime);
    }
  }

  const timeMode: TimeMode = startTime ? 'manual' : minutes > 0 ? 'timer' : 'none';
  let importance: Importance = 3;
  if (IMPORTANCE_HIGH.some((w) => lower.includes(w))) importance = 4;
  if (IMPORTANCE_LOW.some((w) => lower.includes(w))) importance = 2;

  let date = today;
  if (/(?:^|\s)(دیروز|yesterday)(?:\s|$)/i.test(normalized)) date = addDays(today, -1);
  else if (/(?:^|\s)(فردا|tomorrow)(?:\s|$)/i.test(normalized)) date = addDays(today, 1);

  // عنوان: متن تمیزشده بدون عبارت‌های زمان
  const NUM = '[0-9۰-۹٠-٩]';
  let title = raw
    .replace(new RegExp(`((?:for\s+|به\s+مدت\s+|به\s+)?${NUM}+(?:[.,]${NUM}+)?\s*(?:ساعت|ساعته|دقیقه|hours?|hrs?|minutes?|mins?|min|h|m))(?![a-z])`, 'gi'), '')
    .replace(new RegExp(`(${NUM}{1,2}[:.]${NUM}{2}\s*(?:تا|-|الی|to|–|—)\s*${NUM}{1,2}[:.]${NUM}{2})`, 'gi'), '')
    .replace(/^(امروز|دیروز|فردا|today|yesterday|tomorrow)\s*/iu, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+(for|به مدت|به)\s*$/iu, '')
    .replace(/[،,.\-\s]+$/u, '')
    .trim();
  if (!title) title = raw.slice(0, 60);

  return {
    title: title.slice(0, 80),
    category,
    date,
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
  const lang = langOf(data);
  const t = (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const out: Insight[] = [];
  const acts = data.activities.filter((a) => a.completed);
  const week = acts.filter((a) => a.date >= addDays(today, -6));
  const day = summarizeDay(data.activities, today);
  const streak = activeStreak(data.activities, today);
  const planet = data.planet;

  if (acts.length === 0) {
    out.push({ icon: 'leaf', title: t('ins.empty.title'), text: t('ins.empty.text') });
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
    const cat = categoryOf(data, topCat);
    out.push({
      icon: 'chart',
      title: t('ins.top.title'),
      text: t('ins.top.text', { cat: catName(cat, lang) }),
    });
  }

  // دسته‌های غایب در هفته
  const present = new Set(week.map((a) => a.category));
  const missing = allCategories(data).filter((c) => !present.has(c.id));
  if (missing.length >= 2 && week.length >= 2) {
    const names = missing
      .slice(0, 2)
      .map((c) => `“${catName(c, lang)}”`)
      .join(t('ins.balance.and'));
    out.push({
      icon: 'scale',
      title: t('ins.balance.title'),
      text: t('ins.balance.text', { list: names }),
    });
  }

  // عادت پیوسته
  if (streak >= 3) {
    out.push({
      icon: 'flame',
      title: t('ins.streak.title', { n: num(streak, lang) }),
      text: t('ins.streak.text'),
    });
  } else if (week.length > 0) {
    out.push({ icon: 'chart', title: t('ins.chain.title'), text: t('ins.chain.text') });
  }

  // توسعهٔ سیاره در برابر منابع
  const dev = totalDev(planet);
  if (
    dev === 0 &&
    planet.resources.knowledge + planet.resources.life + planet.resources.energy + planet.resources.matter >= 20
  ) {
    out.push({ icon: 'building', title: t('ins.idle.title'), text: t('ins.idle.text') });
  } else if (dev > 0) {
    const low = BRANCHES.map((b) => ({ b, lv: planet.dev[b.id] })).sort((a, b) => a.lv - b.lv)[0];
    if (low.lv <= 1) {
      out.push({
        icon: low.b.iconName,
        title: t('ins.branch.title', { branch: branchName(low.b.id, lang) }),
        text: t('ins.branch.text', { branch: branchName(low.b.id, lang) }),
      });
    }
  }

  // خستگی / تعادل روز
  if (day.completed.length >= 4 && day.minutes >= 180) {
    out.push({ icon: 'moon', title: t('ins.busy.title'), text: t('ins.busy.text') });
  }

  const level = levelInfo(planet.totalXp);
  const stage = stageOf(planet);
  if (stage.next) {
    const gap = growthGap(planet, stage.next);
    out.push({
      icon: 'planet',
      title: t('ins.level.title', { level: num(level.level, lang) }),
      text: t('ins.level.text', { list: formatGap(gap, lang) }),
    });
  } else {
    out.push({ icon: 'planet', title: t('ins.level.title', { level: num(level.level, lang) }), text: t('ins.level.max') });
  }
  return out.slice(0, 5);
}

/** پیام کوتاه همراه برای کارت خانه. */
export function companionMessage(data: AppData, today = todayKey()): string {
  const lang = langOf(data);
  const day = summarizeDay(data.activities, today);
  if (day.completed.length === 0) {
    const insights = buildInsights(data, today);
    if (data.activities.length > 0 && insights[0]?.text) return insights[0].text;
    return translate(lang, day.completed.length === 0 && data.activities.length === 0 ? 'reply.summaryEmpty' : 'comp.none');
  }
  if (day.completed.length >= 3 || day.minutes >= 90) {
    return translate(lang, 'comp.busy', {
      n: num(day.completed.length, lang),
      time: fmtMinutes(day.minutes, lang),
    });
  }
  return translate(lang, 'comp.some', { time: fmtMinutes(day.minutes, lang) });
}

/** پاسخ حالت محلی به پیام کاربر (فارسی و انگلیسی). */
export function localReply(message: string, data: AppData, today = todayKey(), history: ChatMessage[] = []): string {
  const lang = langOf(data);
  const t = (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const text = normalizeDigits(message.trim());
  const lower = text.toLowerCase();
  const day = summarizeDay(data.activities, today);
  const lastUserMessage = [...history].reverse().find((item) => item.role === 'user')?.content?.trim();

  if (/^(راهنما|راهنمای\s*(دستورات|کدها)?|guide|commands)$/i.test(text)) {
    return lang === 'en'
      ? [
          'ORYTH local commands:',
          '• today-summary — today’s completed activities, time, XP and resources.',
          '• next-mission — the next available daily or personal mission.',
          '• planet-status — planet level, development and what is needed next.',
          '• motivation — a short, realistic encouragement based on your progress.',
          '• help — a quick response about using the companion.',
          '',
          'Send any command as a message. You can also write naturally. If you need help, send “guide”.',
        ].join('\n')
      : [
          'راهنمای کدهای دستوری ORYTH',
          '• خلاصه‌امروز — فعالیت‌های تکمیل‌شده، زمان، XP و منابع امروز.',
          '• ماموریت‌بعدی — نزدیک‌ترین مأموریت روزانه یا شخصیِ قابل انجام.',
          '• وضعیت‌سیاره — سطح سیاره، میزان توسعه و نیازهای مرحله بعد.',
          '• انگیزه — یک پیام کوتاه و واقع‌بینانه بر اساس روند پیشرفتت.',
          '• کمک — راهنمایی کوتاه برای استفاده از همراه هوشمند.',
          '',
          'هر کد را به‌تنهایی بفرست تا اجرا شود. می‌توانی عادی هم سؤال بپرسی. اگر کمک خواستی، فقط بنویس «راهنما».',
        ].join('\n');
  }

  if (/(ادامه بده|ادامه.?اش|همون موضوع|حرف قبلیم|گفتگوی قبلی|یادت هست|continue|previous topic|what we discussed)/i.test(text) && lastUserMessage) {
    const previous = lastUserMessage.length > 150 ? lastUserMessage.slice(0, 147) + '…' : lastUserMessage;
    return lang === 'en'
      ? `Yes — the last thing you brought up was: “${previous}”. Would you like to continue from there, or has something changed?`
      : `آره، آخرین موضوعی که مطرح کردی این بود: «${previous}». دوست داری از همون‌جا ادامه بدیم یا چیزی تغییر کرده؟`;
  }

  if (/(دلم گرفته|حالم خوب نیست|خیلی ناراحتم|تنها هستم|می.?ترسم|نگرانم|استرس دارم|خسته شدم|sad|lonely|afraid|anxious|overwhelmed|feeling down)/i.test(text)) {
    return lang === 'en'
      ? 'I’m here with you. We don’t have to rush into fixing anything. What part of this is weighing on you the most right now?'
      : 'من اینجام و گوش می‌دم. لازم نیست همین الان دنبال راه‌حل بگردیم. الان کدوم بخش این موضوع بیشتر از همه فشارت می‌ده؟';
  }

  const isGreeting = /سلام|درود|وقت بخیر|^hi\b|^hello\b|hey\b/.test(lower);
  if (isGreeting && text.length < 40) {
    return t('reply.greeting', { n: num(day.completed.length, lang) });
  }
  if (/خلاصه|گزارش|امروز|summary|today|report/.test(lower)) {
    if (day.completed.length === 0) return t('reply.summaryEmpty');
    const resText = RESOURCE_IDS.map((id) => num(day.resources[id], lang)).join(' / ');
    return t('reply.summary', {
      n: num(day.completed.length, lang),
      time: fmtMinutes(day.minutes, lang),
      xp: num(day.xp, lang),
      res: resText,
    });
  }
  if (/مأموریت|ماموریت|هدف|mission|goal/.test(lower)) {
    const ms = [...dailyMissions(data, today), ...personalMissions(data)];
    const nextMs = ms.find((m) => !m.done) ?? ms.find((m) => m.done && !m.claimed);
    if (nextMs) {
      return t('reply.missionFind', {
        title: nextMs.title,
        desc: nextMs.description,
        p: num(nextMs.progress, lang),
        t: num(nextMs.target, lang),
      });
    }
    return t('reply.missionDone');
  }
  if (/سیاره|تمدن|توسعه|سطح|planet|level|develop/.test(lower)) {
    const level = levelInfo(data.planet.totalXp);
    const stage = stageOf(data.planet);
    const dev = totalDev(data.planet);
    if (stage.next) {
      return t('reply.planetNext', {
        level: num(level.level, lang),
        dev: num(dev, lang),
        list: formatGap(growthGap(data.planet, stage.next), lang),
      });
    }
    return t('reply.planetMax', { dev: num(dev, lang) });
  }
  if (/انگیزه|خسته|بی‌انگیزه|ناراحت|سخت|motivat|tired|hard|sad|stuck/.test(lower)) {
    const streak = activeStreak(data.activities, today);
    return streak > 0 ? t('reply.motivateStreak', { n: num(streak, lang) }) : t('reply.motivate');
  }
  if (/یادت باشه|به خاطر بسپار|یادداشت کن|remember|memorize/.test(lower)) {
    return t('reply.memoryHint');
  }
  if (/کمک|چیکار|چه کار|help|what can you/.test(lower)) {
    return t('reply.help');
  }
  const supportedTopic = /(فعالیت|ثبت|انجام دادم|درس|مطالعه|کتاب|ورزش|کمک|مهربانی|هنر|محیط|مسئولیت|منبع|منابع|دانش|انرژی|ماده|زندگی|تقویم|تاریخ|روز|هفته|ماه|امتیاز|xp|سازه|ساخت|تنظیمات|سیاره|تمدن|توسعه|سطح|ماموریت|مأموریت|هدف|خلاصه|گزارش|امروز|انگیزه|خسته|یادت باشه|به خاطر بسپار|یادداشت کن|کمک|چیکار|چه کار|activity|log|record|study|read|book|exercise|helped|kindness|art|environment|responsibility|resource|knowledge|energy|matter|calendar|date|day|week|month|score|structure|build|settings|planet|civilization|develop|level|mission|goal|summary|report|today|motivation|tired|remember|memorize|help|what can you)/i.test(lower);
  if (!supportedTopic) {
    return lang === 'en'
      ? "I didn’t understand that clearly. I can help with your activities, calendar, missions, resources, planet progress, and daily summary. Could you rephrase it or choose one of those topics?"
      : "منظورت رو دقیق متوجه نشدم. می‌تونم دربارهٔ فعالیت‌ها، تقویم، مأموریت‌ها، منابع، پیشرفت سیاره و خلاصهٔ روز راهنمایی‌ات کنم. می‌تونی واضح‌تر بگی یا یکی از این موضوع‌ها رو انتخاب کنی؟";
  }

  const insights = buildInsights(data, today);
  const picked = insights[0];
  if (picked) {
    return lang === 'en'
      ? `One thing I noticed: ${picked.text} Does that match how things have felt to you?`
      : `یه نکته در روندت به چشمم اومد: ${picked.text} خودت هم همین حس رو داری؟`;
  }
  return t('reply.fallback');
}

/* ---------- ارائه‌دهنده‌های هوش ---------- */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiProvider {
  id: string;
  label: string;
  isConfigured(settings: AiSettings): boolean;
  chat(input: { message: string; data: AppData; history: ChatMessage[]; today?: string }): Promise<string>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** حالت محلی: همیشه در دسترس، بدون شبکه؛ پاسخ‌ها قاعده‌محور و شفاف هستند. */
export const localProvider: AiProvider = {
  id: 'local',
  label: 'Local',
  isConfigured: () => true,
  async chat({ message, data, history, today }) {
    await sleep(160);
    return localReply(message, data, today ?? todayKey(), history);
  },
};

function buildSystemPrompt(data: AppData, today: string): string {
  const lang = langOf(data);
  const day = summarizeDay(data.activities, today);
  const stage = stageOf(data.planet);
  const level = levelInfo(data.planet.totalXp);
  const memories = data.memories.map((m) => `- ${m.text}`).join('\n') || '- (empty)';
  const nextNeed = stage.next ? formatGap(growthGap(data.planet, stage.next), lang) : 'none';
  const replyLang = lang === 'en' ? 'English' : 'Persian (فارسی)';
  return [
    'You are the calm, realistic and supportive AI companion inside ORYTH, a personal-growth app that turns real-life actions into a living planet.',
    `Always reply in ${replyLang}. Keep answers short (max ~120 words), warm and practical.`,
    'Never invent numbers about the user. Use only the data below.',
    'Never decide XP or resource rewards; the deterministic scoring engine does that. If asked for rewards, explain that the app scoring engine calculates them.',
    'If the user is upset or venting, listen first, acknowledge carefully, and ask one gentle open question; do not force motivation or turn private feelings into scores.',
    'Use the recent conversation history to maintain continuity. Never pretend to remember details that are not in the supplied history or app data.',
    'Private Inner World notes and private story text are intentionally excluded from your context. Never claim to have read them.',
    'If the user asks to remember something, suggest saving it in Companion Memory.',
    `Today: ${day.completed.length} completed activities, ${day.minutes} minutes, ${day.xp} XP.`,
    `Recent activities: ${data.activities.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((a) => `${a.date}: ${a.title} (${a.completed ? 'completed' : 'in progress'}, ${a.minutes} min)`).join(' | ') || 'none'}.`,
    `Progress insights: ${buildInsights(data, today).slice(0, 4).map((item) => `${item.title}: ${item.text}`).join(' | ') || 'none'}.`,
    `Planet level ${level.level}, total XP ${data.planet.totalXp}, structures built ${totalDev(data.planet)} of ${MAX_BRANCH_LEVEL * 4}.`,
    `To grow further: ${nextNeed}.`,
    `Resources: knowledge ${data.planet.resources.knowledge}, life ${data.planet.resources.life}, energy ${data.planet.resources.energy}, matter ${data.planet.resources.matter}.`,
    `Development: nature ${data.planet.dev.nature}, science ${data.planet.dev.science}, infrastructure ${data.planet.dev.infrastructure}, exploration ${data.planet.dev.exploration}.`,
    `User memories:\n${memories}`,
  ].join('\n');
}

/** سرویس سازگار با OpenAI. در حالت proxy کلیدی از دستگاه فرستاده نمی‌شود. */
export const openAICompatibleProvider: AiProvider = {
  id: 'openai-compatible',
  label: 'OpenAI-compatible',
  isConfigured(settings) {
    return (
      settings.provider === 'openai' &&
      settings.endpoint.trim().length > 0 &&
      (settings.via === 'proxy' || settings.apiKey.trim().length > 0)
    );
  },
  async chat({ message, data, history, today }) {
    const ai = data.ai;
    const day = today ?? todayKey();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (ai.via !== 'proxy' && ai.apiKey.trim()) headers.Authorization = `Bearer ${ai.apiKey.trim()}`;
    const res = await fetch(ai.endpoint.trim(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: ai.model.trim() || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: buildSystemPrompt(data, day) },
          ...history.slice(-8),
          { role: 'user', content: message },
        ],
        temperature: 0.7,
        max_tokens: 400,
      }),
    });
    if (!res.ok) throw new Error(`AI service error ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error('Empty AI response');
    return content;
  },
};

/** ارائه‌دهندهٔ فعال بر اساس تنظیمات؛ اگر سرویس تنظیم نشده باشد، حالت محلی. */
export function activeProvider(settings: AiSettings): AiProvider {
  return openAICompatibleProvider.isConfigured(settings) ? openAICompatibleProvider : localProvider;
}

export async function cloudReply(
  message: string,
  data: AppData,
  history: ChatMessage[],
  today = todayKey(),
): Promise<string> {
  return openAICompatibleProvider.chat({ message, data, history, today });
}

export function isCloudConfigured(data: AppData): boolean {
  return openAICompatibleProvider.isConfigured(data.ai);
}

export function aiStatusText(data: AppData): { mode: 'local' | 'cloud'; proxy: boolean } {
  const cloud = isCloudConfigured(data);
  return { mode: cloud ? 'cloud' : 'local', proxy: cloud && data.ai.via === 'proxy' };
}

export function activityTimeText(a: Activity, lang: Lang = 'fa'): string {
  if (a.startTime && a.endTime) {
    if (lang === 'en') return `${a.startTime} – ${a.endTime}`;
    return `${a.startTime} تا ${a.endTime}`;
  }
  if (a.minutes > 0) return fmtMinutes(a.minutes, lang);
  return translate(lang, 'c.noTime');
}

export { allCategories, categoryOf };
export type { Category, ResourceId };
