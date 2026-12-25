/** تاریخ شمسی/میلادی، ساعت، عدد و متن زمان به دو زبان فارسی و انگلیسی. */
import type { Lang } from '../types';

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - div(a, b) * b;

/* ---------- تبدیل تاریخ میلادی و شمسی (الگوریتم جلالی) ---------- */

function jalCal(jy: number) {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324,
    2394, 2456, 3178,
  ];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * ((gm + 9) % 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(j % 1461, 4) * 5 + 308;
  const gd = div(i % 153, 5) + 1;
  const gm = (div(i, 153) % 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export function toJalali(key: string): JalaliDate {
  const [y, m, d] = key.split('-').map(Number);
  return d2j(g2d(y, m || 1, d || 1));
}

export function fromJalali(jy: number, jm: number, jd: number): string {
  const g = d2g(j2d(jy, jm, jd));
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

export function isJalaliLeap(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

/* ---------- تاریخ ---------- */

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseKey(a).getTime() - parseKey(b).getTime()) / 86400000);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = parseKey(key);
  return !Number.isNaN(d.getTime()) && dateKey(d) === key;
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const GREG_MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const GREG_MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** روزهای هفته از شنبه (فارسی) */
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_EN_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** شمارهٔ روز هفته از شنبه (۰ تا ۶) */
export function weekdayFromSaturday(key: string): number {
  const jsDay = parseKey(key).getDay(); // ۰ یکشنبه ... ۶ شنبه
  return (jsDay + 1) % 7;
}

/* ---------- عدد، زمان و مدت ---------- */

/** عدد را با رقم‌های فارسی نشان می‌دهد. */
export function faNum(value: number, maxFraction = 0): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('fa-IR', { maximumFractionDigits: maxFraction });
}

/** سال یا عدد بدون جداکنندهٔ هزارگان؛ فارسی: رقم فارسی */
export function plainDigits(value: number, lang: Lang = 'fa'): string {
  const s = String(Math.round(value));
  if (lang === 'en') return s;
  return s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** عدد با توجه به زبان: رقم فارسی برای فارسی، رقم لاتین برای انگلیسی. */
export function num(value: number, lang: Lang, maxFraction = 0): string {
  if (!Number.isFinite(value)) return '—';
  if (lang === 'fa') return faNum(value, maxFraction);
  return value.toLocaleString('en-US', { maximumFractionDigits: maxFraction });
}

/** ساخت HH:MM از ساعت و دقیقه */
export function makeTime(h: number, m: number): string {
  return `${String(((h % 24) + 24) % 24).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;
}

/** اختلاف دقیقه بین دو ساعت HH:MM (اگر از نیمه‌شب گذشته باشد، درست حساب می‌شود). */
export function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 0;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

/** «۴۵ دقیقه» یا «۱ ساعت و ۲۰ دقیقه» — با توجه به زبان */
export function fmtMinutes(total: number, lang: Lang = 'fa'): string {
  const m = Math.max(0, Math.round(total));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (lang === 'en') {
    if (h === 0) return `${rem} min`;
    if (rem === 0) return `${h} h`;
    return `${h} h ${rem} min`;
  }
  if (h === 0) return `${faNum(rem)} دقیقه`;
  if (rem === 0) return `${faNum(h)} ساعت`;
  return `${faNum(h)} ساعت و ${faNum(rem)} دقیقه`;
}

/** «۰۲:۳۵» با رقم فارسی یا «02:35» با رقم لاتین */
export function clockText(totalSeconds: number, lang: Lang = 'fa'): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (lang === 'fa') {
    const fa = (n: number) => faNum(n).padStart(2, '۰');
    return h > 0 ? `${fa(h)}:${fa(m)}:${fa(sec)}` : `${fa(m)}:${fa(sec)}`;
  }
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function timeRangeText(start?: string, end?: string, lang: Lang = 'fa'): string {
  if (!start) return '';
  if (lang === 'en') return end ? `${start} – ${end}` : start;
  const fa = (t: string) => t.split(':').map((p) => faNum(Number(p)).padStart(2, '۰')).join(':');
  return end ? `${fa(start)} تا ${fa(end)}` : fa(start);
}

/* ---------- تاریخ کوتاه و بلند با توجه به زبان ---------- */

/** «۳ دی» برای فارسی؛ «25 Dec» برای انگلیسی */
export function shortDate(key: string, lang: Lang = 'fa'): string {
  if (lang === 'en') {
    const d = parseKey(key);
    return `${d.getDate()} ${GREG_MONTHS_EN_SHORT[d.getMonth()]}`;
  }
  const j = toJalali(key);
  return `${faNum(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/** «سه‌شنبه ۳ دی ۱۴۰۵» برای فارسی؛ «Friday, 25 December 2026» برای انگلیسی */
export function longDate(key: string, lang: Lang = 'fa'): string {
  if (lang === 'en') {
    const d = parseKey(key);
    return `${WEEKDAYS_EN[d.getDay()]}, ${d.getDate()} ${GREG_MONTHS_EN[d.getMonth()]} ${d.getFullYear()}`;
  }
  const j = toJalali(key);
  return `${WEEKDAYS[weekdayFromSaturday(key)]} ${faNum(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${plainDigits(j.jy, 'fa')}`;
}

/** برچسب کوتاه نمودار (فقط عدد روز) */
export function dayNumber(key: string, lang: Lang = 'fa'): string {
  if (lang === 'en') return String(parseKey(key).getDate());
  return faNum(toJalali(key).jd);
}

/** «امروز»، «دیروز»، «۳ روز پیش» یا تاریخ کوتاه */
export function relativeDay(key: string, lang: Lang = 'fa'): string {
  const delta = diffDays(todayKey(), key);
  if (delta === 0) return lang === 'en' ? 'Today' : 'امروز';
  if (delta === 1) return lang === 'en' ? 'Yesterday' : 'دیروز';
  if (delta > 1 && delta < 7) return lang === 'en' ? `${delta} days ago` : `${faNum(delta)} روز پیش`;
  return shortDate(key, lang);
}

/* ---------- تقویم با توجه به زبان: شمسی برای فارسی، میلادی برای انگلیسی ---------- */

export interface CalCursor {
  year: number;
  month: number; // ۱ تا ۱۲
}

export function calFromKey(key: string, lang: Lang): CalCursor {
  if (lang === 'en') {
    const d = parseKey(key);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }
  const j = toJalali(key);
  return { year: j.jy, month: j.jm };
}

export function calKey(year: number, month: number, day: number, lang: Lang): string {
  if (lang === 'en') {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return fromJalali(year, month, day);
}

export function calDaysInMonth(year: number, month: number, lang: Lang): number {
  if (lang === 'en') return new Date(year, month, 0).getDate();
  return jalaliMonthDays(year, month);
}

export function calMonthLabel(year: number, month: number, lang: Lang): string {
  if (lang === 'en') return `${GREG_MONTHS_EN[month - 1]} ${year}`;
  return `${JALALI_MONTHS[month - 1]} ${plainDigits(year, 'fa')}`;
}

export function calShift(cursor: CalCursor, delta: number): CalCursor {
  let month = cursor.month + delta;
  let year = cursor.year;
  if (month < 1) {
    month = 12;
    year -= 1;
  } else if (month > 12) {
    month = 1;
    year += 1;
  }
  return { year, month };
}

/** خانه‌های خالی ابتدای ماه (فارسی: شنبه‌اول، انگلیسی: یکشنبه‌اول) */
export function calLeadBlanks(year: number, month: number, lang: Lang): number {
  const first = calKey(year, month, 1, lang);
  if (lang === 'en') return parseKey(first).getDay();
  return weekdayFromSaturday(first);
}

export function calWeekdayHeaders(lang: Lang): string[] {
  return lang === 'en' ? WEEKDAYS_EN_SHORT : WEEKDAYS_SHORT;
}

export function calWeekdayShort(key: string, lang: Lang): string {
  const d = parseKey(key);
  if (lang === 'en') return WEEKDAYS_EN_SHORT[d.getDay()].slice(0, 1);
  return WEEKDAYS[weekdayFromSaturday(key)].slice(0, 1);
}

/** میان‌برهای قدیمی فقط برای فارسی (سازگاری) */
export function faShort(key: string): string {
  return shortDate(key, 'fa');
}

export function faLong(key: string): string {
  return longDate(key, 'fa');
}

export function formatMinutes(total: number): string {
  return fmtMinutes(total, 'fa');
}

export function faClock(totalSeconds: number): string {
  return clockText(totalSeconds, 'fa');
}
