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



const EXTRA_QUESTIONS: Record<string, QuizQuestionText[]> = {
  'solar-system': [
    {
      fa: { q: 'کدام گروه از سیاره‌ها سنگی هستند؟', options: ['چهار سیارهٔ درونی', 'چهار سیارهٔ بیرونی', 'همهٔ سیاره‌ها', 'فقط مشتری و زحل'], answer: 0 },
      en: { q: 'Which group of planets is rocky?', options: ['The four inner planets', 'The four outer planets', 'All planets', 'Only Jupiter and Saturn'], answer: 0 },
    },
    {
      fa: { q: 'چرا در فضا فاصله‌ها را گاهی با زمان رسیدن نور بیان می‌کنیم؟', options: ['چون نور بسیار کند است', 'چون نور سرعت بسیار زیادی دارد اما فاصله‌ها عظیم‌اند', 'چون نور در فضا متوقف می‌شود', 'چون سیاره‌ها نور تولید نمی‌کنند'], answer: 1 },
      en: { q: 'Why are cosmic distances sometimes described by light-travel time?', options: ['Because light is very slow', 'Because light is fast but distances are enormous', 'Because light stops in space', 'Because planets do not emit light'], answer: 1 },
    },
  ],
  stars: [
    {
      fa: { q: 'چه چیزی باعث می‌شود هستهٔ ستاره در برابر گرانش پایدار بماند؟', options: ['فشار ناشی از انرژی همجوشی', 'بادهای زمینی', 'نور ماه', 'حلقه‌های سیاره‌ای'], answer: 0 },
      en: { q: 'What helps a star’s core resist gravitational collapse?', options: ['Pressure from fusion energy', 'Earth winds', 'Moonlight', 'Planetary rings'], answer: 0 },
    },
    {
      fa: { q: 'سرنوشت معمول ستاره‌ای با جرم نزدیک به خورشید چیست؟', options: ['سیاه‌چاله', 'کوتولهٔ سفید', 'ستارهٔ نوترونی', 'ابرنواختر بسیار پرانرژی'], answer: 1 },
      en: { q: 'What is the usual fate of a star with a mass similar to the Sun?', options: ['Black hole', 'White dwarf', 'Neutron star', 'A very energetic supernova'], answer: 1 },
    },
  ],
  'star-birth': [
    {
      fa: { q: 'چرا بخش مرکزی ابر گازی هنگام فروپاشی گرم می‌شود؟', options: ['گرانش انرژی پتانسیل را به گرما تبدیل می‌کند', 'نور ماه آن را گرم می‌کند', 'به فضا نزدیک‌تر می‌شود', 'مادهٔ تاریک می‌سوزد'], answer: 0 },
      en: { q: 'Why does the center of a collapsing gas cloud heat up?', options: ['Gravity converts potential energy into heat', 'Moonlight heats it', 'It moves closer to space', 'Dark matter burns'], answer: 0 },
    },
    {
      fa: { q: 'دیسک اطراف پیش‌ستاره چه نقشی دارد؟', options: ['می‌تواند مواد اولیهٔ سیاره‌ها را فراهم کند', 'مانع گرانش می‌شود', 'ستاره را خاموش می‌کند', 'فقط نور را جذب می‌کند'], answer: 0 },
      en: { q: 'What role does the disk around a protostar play?', options: ['It can provide material for planets', 'It blocks gravity', 'It turns the star off', 'It only absorbs light'], answer: 0 },
    },
  ],
  'black-holes': [
    {
      fa: { q: 'آیا سیاه‌چاله مانند جاروبرقی همهٔ اجرام دوردست را می‌مکد؟', options: ['بله، همیشه', 'نه؛ در فاصلهٔ دور گرانش آن مانند هر جرم هم‌جرم دیگری است', 'فقط در روز', 'فقط نور را می‌مکد'], answer: 1 },
      en: { q: 'Does a black hole vacuum up every distant object?', options: ['Yes, always', 'No; far away its gravity is like any object of equal mass', 'Only during the day', 'It only sucks in light'], answer: 1 },
    },
    {
      fa: { q: 'چرا گاز نزدیک سیاه‌چاله می‌تواند بسیار درخشان شود؟', options: ['به دلیل گرم شدن و تابش در دیسک برافزایشی', 'چون خود سیاه‌چاله نور می‌تاباند', 'چون افق رویداد ستاره است', 'به دلیل بازتاب نور خورشید'], answer: 0 },
      en: { q: 'Why can gas near a black hole become extremely bright?', options: ['It heats and radiates in an accretion disk', 'The black hole itself shines', 'The event horizon is a star', 'It reflects sunlight'], answer: 0 },
    },
  ],
  galaxies: [
    {
      fa: { q: 'چه نیرویی ساختار یک کهکشان را کنار هم نگه می‌دارد؟', options: ['گرانش', 'اصطکاک هوا', 'نیروی شناوری', 'صدای ستاره‌ها'], answer: 0 },
      en: { q: 'What force holds a galaxy together?', options: ['Gravity', 'Air friction', 'Buoyancy', 'Sound from stars'], answer: 0 },
    },
    {
      fa: { q: 'وقتی به کهکشانی بسیار دور نگاه می‌کنیم، چه چیزی را می‌بینیم؟', options: ['آن را در گذشته‌اش', 'آیندهٔ آن را', 'همیشه وضعیت همین لحظه را', 'فقط شکل واقعی بدون تأخیر'], answer: 0 },
      en: { q: 'When we look at a very distant galaxy, what do we see?', options: ['It as it was in the past', 'Its future', 'Always its exact present state', 'Its shape with no delay'], answer: 0 },
    },
  ],
  universe: [
    {
      fa: { q: 'انبساط جهان به چه معناست؟', options: ['فاصلهٔ میان ساختارهای بزرگ‌مقیاس افزایش می‌یابد', 'زمین بزرگ‌تر می‌شود', 'کهکشان‌ها از مرکز یک انفجار در فضای خالی پرتاب شده‌اند', 'سرعت نور بیشتر می‌شود'], answer: 0 },
      en: { q: 'What does the expansion of the universe mean?', options: ['Distances between large-scale structures increase', 'Earth is growing', 'Galaxies fly from an explosion center into empty space', 'The speed of light increases'], answer: 0 },
    },
    {
      fa: { q: 'مادهٔ تاریک را چگونه می‌شناسیم؟', options: ['از اثر گرانشی آن بر ماده و نور', 'با دیدن نور رنگی آن', 'از صدای آن', 'چون مستقیماً با چشم دیده می‌شود'], answer: 0 },
      en: { q: 'How do we know about dark matter?', options: ['Through its gravitational effects on matter and light', 'By seeing its colored glow', 'By hearing it', 'Because it is directly visible'], answer: 0 },
    },
  ],
  'space-physics': [
    {
      fa: { q: 'چرا ماهواره در مدار به زمین سقوط نمی‌کند؟', options: ['سرعت جانبی آن باعث می‌شود پیوسته در حال سقوط آزاد به دور زمین باشد', 'گرانش زمین به آن نمی‌رسد', 'در فضا گرانش وجود ندارد', 'موتورش همیشه آن را بالا می‌کشد'], answer: 0 },
      en: { q: 'Why does a satellite not simply fall to Earth?', options: ['Its sideways speed keeps it in continuous free fall around Earth', 'Earth’s gravity cannot reach it', 'There is no gravity in space', 'Its engine always pushes it up'], answer: 0 },
    },
    {
      fa: { q: 'طبق نسبیت عام، گرانش چگونه توصیف می‌شود؟', options: ['خمیدگی فضا-زمان', 'جریان هوا', 'موج صوتی', 'خاصیت مغناطیسی همهٔ اجسام'], answer: 0 },
      en: { q: 'According to general relativity, how is gravity described?', options: ['Curvature of spacetime', 'Air flow', 'A sound wave', 'A magnetic property of all objects'], answer: 0 },
    },
  ],
};

export function quizFor(lessonId: string, lang: Lang): QuizQuestion[] {
  const list = [...(QUIZZES_TEXT[lessonId] ?? []), ...(EXTRA_QUESTIONS[lessonId] ?? [])];
  return list.map((q) => q[lang]);
}

/** سازگاری: نسخهٔ فارسی همهٔ آزمون‌ها */
export const QUIZZES: Record<string, QuizQuestion[]> = Object.fromEntries(
  Object.entries(QUIZZES_TEXT).map(([id, list]) => [id, list.map((q) => q.fa)]),
);
