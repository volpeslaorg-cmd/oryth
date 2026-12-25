import type { Lang } from '../types';

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
}

export interface QuizQuestionText {
  fa: QuizQuestion;
  en: QuizQuestion;
}

const QUIZZES_TEXT: Record<string, QuizQuestionText[]> = {
  'solar-system': [
    {
      fa: { q: 'چند سیاره در منظومهٔ شمسی به دور خورشید می‌گردند؟', options: ['۶', '۸', '۹', '۱۲'], answer: 1 },
      en: { q: 'How many planets orbit the Sun in the Solar System?', options: ['6', '8', '9', '12'], answer: 1 },
    },
    {
      fa: { q: 'نور خورشید چقدر طول می‌کشد تا به زمین برسد؟', options: ['۸ دقیقه', '۱ ساعت', '۸ ثانیه', '۲۴ ساعت'], answer: 0 },
      en: { q: 'How long does sunlight take to reach Earth?', options: ['8 minutes', '1 hour', '8 seconds', '24 hours'], answer: 0 },
    },
  ],
  stars: [
    {
      fa: { q: 'خورشید در پایان عمرش به چه چیزی تبدیل می‌شود؟', options: ['سیاه‌چاله', 'کوتولهٔ سفید', 'ستارهٔ نوترونی', 'کهکشان'], answer: 1 },
      en: { q: 'What will the Sun become at the end of its life?', options: ['A black hole', 'A white dwarf', 'A neutron star', 'A galaxy'], answer: 1 },
    },
    {
      fa: { q: 'سوخت اصلی ستاره‌ها در همجوشی هسته‌ای چیست؟', options: ['آهن', 'هلیم', 'هیدروژن', 'کربن'], answer: 2 },
      en: { q: 'What is the main fuel of stars in nuclear fusion?', options: ['Iron', 'Helium', 'Hydrogen', 'Carbon'], answer: 2 },
    },
  ],
  'star-birth': [
    {
      fa: { q: 'ستاره‌ها از چه چیزی متولد می‌شوند؟', options: ['سحابی‌های گاز و غبار', 'سیاه‌چاله‌ها', 'برخورد سیاره‌ها', 'انفجار کهکشان'], answer: 0 },
      en: { q: 'What are stars born from?', options: ['Nebulae of gas and dust', 'Black holes', 'Planet collisions', 'Galaxy explosions'], answer: 0 },
    },
    {
      fa: { q: 'چه چیزی سیاره‌ها را در اطراف ستارهٔ جوان می‌سازد؟', options: ['بقایای دیسک گازی', 'نور ستاره', 'مادهٔ تاریک', 'سیارک‌ها'], answer: 0 },
      en: { q: 'What builds planets around a young star?', options: ['The leftover gas disk', 'Star light', 'Dark matter', 'Asteroids'], answer: 0 },
    },
  ],
  'black-holes': [
    {
      fa: { q: 'مرز سیاه‌چاله که هیچ‌چیز از آن فرار نمی‌کند چه نام دارد؟', options: ['کرونا', 'افق رویداد', 'تاج', 'مدار'], answer: 1 },
      en: { q: 'What is the boundary of a black hole called?', options: ['Corona', 'Event horizon', 'Crown', 'Orbit'], answer: 1 },
    },
    {
      fa: { q: 'در مرکز بیشتر کهکشان‌ها چه چیزی قرار دارد؟', options: ['سیاه‌چالهٔ ابرپرجرم', 'خوشهٔ باز', 'ستارهٔ نوترونی', 'سحابی سیاره‌نما'], answer: 0 },
      en: { q: 'What lies at the center of most galaxies?', options: ['A supermassive black hole', 'An open cluster', 'A neutron star', 'A planetary nebula'], answer: 0 },
    },
  ],
  galaxies: [
    {
      fa: { q: 'کهکشان ما چه نوع کهکشانی است؟', options: ['بیضوی', 'نامنظم', 'مارپیچی', 'کروی'], answer: 2 },
      en: { q: 'What type of galaxy is our Milky Way?', options: ['Elliptical', 'Irregular', 'Spiral', 'Spherical'], answer: 2 },
    },
    {
      fa: { q: 'زمین هر چند وقت یک بار گرد مرکز راه شیری می‌چرخد؟', options: ['۲۳۰ میلیون سال', '۱ میلیون سال', '۴٫۵ میلیارد سال', '۳۰ هزار سال'], answer: 0 },
      en: { q: 'How long does the Sun take to orbit the Milky Way’s center?', options: ['230 million years', '1 million years', '4.5 billion years', '30 thousand years'], answer: 0 },
    },
  ],
  universe: [
    {
      fa: { q: 'جهان حدود چند سال پیش آغاز شد؟', options: ['۴٫۵ میلیارد سال', '۱۳٫۸ میلیارد سال', '۱۰۰ میلیون سال', '۱۰۰ میلیارد سال'], answer: 1 },
      en: { q: 'How long ago did the universe begin?', options: ['4.5 billion years', '13.8 billion years', '100 million years', '100 billion years'], answer: 1 },
    },
    {
      fa: { q: 'بیشترین سهم انرژی-مادهٔ جهان از آنِ چیست؟', options: ['مادهٔ معمولی', 'مادهٔ تاریک', 'انرژی تاریک', 'نور'], answer: 2 },
      en: { q: 'What makes up the largest share of the universe?', options: ['Ordinary matter', 'Dark matter', 'Dark energy', 'Light'], answer: 2 },
    },
  ],
  'space-physics': [
    {
      fa: { q: 'نیرویی که زمین را در مدار خورشید نگه می‌دارد چیست؟', options: ['مغناطیس', 'گرانش', 'اصطکاک', 'فشار نور'], answer: 1 },
      en: { q: 'Which force keeps Earth in orbit around the Sun?', options: ['Magnetism', 'Gravity', 'Friction', 'Light pressure'], answer: 1 },
    },
    {
      fa: { q: 'سرعت نور در خلأ چقدر است؟', options: ['۳۰۰ هزار کیلومتر بر ثانیه', '۳۰۰ هزار متر بر ثانیه', '۳ میلیون کیلومتر بر ثانیه', '۳۰ هزار کیلومتر بر ثانیه'], answer: 0 },
      en: { q: 'What is the speed of light in vacuum?', options: ['300,000 km/s', '300,000 m/s', '3 million km/s', '30,000 km/s'], answer: 0 },
    },
  ],
};

export function quizFor(lessonId: string, lang: Lang): QuizQuestion[] {
  const list = QUIZZES_TEXT[lessonId] ?? [];
  return list.map((q) => q[lang]);
}

/** سازگاری: نسخهٔ فارسی همهٔ آزمون‌ها */
export const QUIZZES: Record<string, QuizQuestion[]> = Object.fromEntries(
  Object.entries(QUIZZES_TEXT).map(([id, list]) => [id, list.map((q) => q.fa)]),
);
