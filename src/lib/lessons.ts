import type { Lang } from '../types';

export interface LessonText {
  fa: string;
  en: string;
}

export interface Lesson {
  id: string;
  icon: string;
  iconName: string;
  title: LessonText;
  summary: LessonText;
  minutes: number;
  paragraphs: LessonText[];
  fact: LessonText;
}

/** درس‌های کوتاه آموزش نجوم (فارسی و انگلیسی). */
export const LESSONS: Lesson[] = [
  {
    id: 'solar-system',
    icon: '🪐',
    iconName: 'planet',
    title: { fa: 'منظومهٔ شمسی', en: 'The Solar System' },
    summary: {
      fa: 'خورشید، هشت سیاره و جایگاه کوچک ما در این خانواده.',
      en: 'The Sun, eight planets and our small place in this family.',
    },
    minutes: 3,
    paragraphs: [
      {
        fa: 'منظومهٔ شمسی ما یک ستارهٔ متوسط به نام خورشید دارد که ۹۹٫۸ درصد جرم کل منظومه را در خود جمع کرده است. دور خورشید هشت سیاره در مدارهایی تقریباً دایره‌ای می‌گردند.',
        en: 'Our Solar System has one medium-sized star, the Sun, which holds 99.8% of the total mass. Eight planets travel around the Sun in nearly circular orbits.',
      },
      {
        fa: 'چهار سیارهٔ نزدیک‌تر — عطارد، ناهید، زمین و مریخ — سنگی و کوچک‌اند. چهار سیارهٔ دورتر — مشتری، زحل، اورانوس و نپتون — غول‌های گازی و یخی هستند و حلقه‌ها و قمرهای بسیاری دارند.',
        en: 'The four inner planets — Mercury, Venus, Earth and Mars — are small and rocky. The four outer planets — Jupiter, Saturn, Uranus and Neptune — are gas and ice giants with many moons and rings.',
      },
      {
        fa: 'فاصله‌ها در فضا بسیار بزرگ‌اند: نور خورشید حدود ۸ دقیقه طول می‌کشد تا به زمین برسد، و از خورشید به نپتون بیش از ۴ ساعت.',
        en: 'Distances in space are huge: sunlight takes about 8 minutes to reach Earth, and more than 4 hours to reach Neptune.',
      },
    ],
    fact: {
      fa: 'اگر خورشید به اندازهٔ یک توپ بسکتبال باشد، زمین به اندازهٔ یک نخود در فاصلهٔ حدود ۲۷ متری آن است.',
      en: 'If the Sun were the size of a basketball, Earth would be a pea about 27 meters away.',
    },
  },
  {
    id: 'stars',
    icon: '✨',
    iconName: 'star',
    title: { fa: 'ستاره‌ها و چرخهٔ عمر آن‌ها', en: 'Stars and their life cycle' },
    summary: {
      fa: 'از تولد در سحابی تا پایان آرام یا انفجاری.',
      en: 'From birth in a nebula to a quiet or explosive end.',
    },
    minutes: 4,
    paragraphs: [
      {
        fa: 'ستاره‌ها از ابرهای عظیم گاز و غبار (سحابی‌ها) ساخته می‌شوند که گرانش آن‌ها را فشرده می‌کند. وقتی دما و فشار در مرکز به اندازهٔ کافی برسد، همجوشی هسته‌ای آغاز می‌شود: هیدروژن به هلیم تبدیل می‌شود و نور می‌آفریند.',
        en: 'Stars form from huge clouds of gas and dust (nebulae) pulled together by gravity. When the core becomes hot and dense enough, nuclear fusion starts: hydrogen turns into helium and creates light.',
      },
      {
        fa: 'ستاره‌ای مثل خورشید میلیاردها سال آرام می‌سوزد. در پایان عمرش به غول سرخ تبدیل می‌شود، لایه‌های بیرونی‌اش را بیرون می‌ریزد و هسته‌ای داغ به نام کوتولهٔ سفید باقی می‌ماند.',
        en: 'A star like the Sun burns calmly for billions of years. Near the end it becomes a red giant, sheds its outer layers and leaves a hot core called a white dwarf.',
      },
      {
        fa: 'ستاره‌های بسیار پرجرم‌تر سرنوشت متفاوتی دارند: در پایان عمرشان در انفجاری عظیم به نام ابرنواختر منفجر می‌شوند و هسته‌شان به ستارهٔ نوترونی یا سیاه‌چاله تبدیل می‌شود.',
        en: 'Much heavier stars end differently: they explode as a supernova and their core becomes a neutron star or a black hole.',
      },
    ],
    fact: {
      fa: 'بسیاری از اتم‌های بدن تو — مانند کلسیم استخوان‌ها و آهن خون — در دل ستاره‌های قدیمی ساخته شده‌اند.',
      en: 'Many atoms in your body — such as calcium in bones and iron in blood — were made inside ancient stars.',
    },
  },
  {
    id: 'star-birth',
    icon: '🌌',
    iconName: 'sparkles',
    title: { fa: 'تولد ستاره‌ها', en: 'Starbirth' },
    summary: {
      fa: 'چگونه یک ابر سرد و تاریک به خورشیدی تازه تبدیل می‌شود.',
      en: 'How a cold, dark cloud becomes a new sun.',
    },
    minutes: 3,
    paragraphs: [
      {
        fa: 'درون سحابی‌های مولکولی، گاز و غبار بسیار سرد هستند. موج‌های کوچک یا برخورد با ابری دیگر باعث می‌شود بخشی از ابر زیر وزن خودش فرو بریزد.',
        en: 'Inside molecular clouds, gas and dust are very cold. Small waves or a collision with another cloud make part of the cloud collapse under its own weight.',
      },
      {
        fa: 'هستهٔ در حال فروپاشی سریع‌تر می‌چرخد و دیسکی از گاز دور آن شکل می‌گیرد. بخشی از ماده به شکل فواره‌های نیرومند از دو قطب بیرون زده می‌شود.',
        en: 'The collapsing core spins faster and a disk of gas forms around it. Some material is thrown out as powerful jets from both poles.',
      },
      {
        fa: 'وقتی دما به میلیون‌ها درجه رسید، همجوشی هسته‌ای روشن می‌شود و ستارهٔ جوان متولد می‌شود. باقی‌ماندهٔ دیسک می‌تواند سیاره‌ها را بسازد — همان‌طور که در منظومهٔ ما اتفاق افتاد.',
        en: 'When the temperature reaches millions of degrees, fusion ignites and a young star is born. The rest of the disk can form planets — as happened in our Solar System.',
      },
    ],
    fact: {
      fa: 'ستاره‌های نوزاد در تصاویر تلسکوپ‌ها اغلب درون «ستون‌ها» و «پیله‌های» غبار پنهان‌اند و فقط در نور مادون‌سرخ دیده می‌شوند.',
      en: 'Newborn stars are often hidden inside pillars and cocoons of dust and are only visible in infrared light.',
    },
  },
  {
    id: 'black-holes',
    icon: '🕳️',
    iconName: 'orbit',
    title: { fa: 'سیاه‌چاله‌ها', en: 'Black holes' },
    summary: {
      fa: 'جایی که گرانش حتی نور را هم رها نمی‌کند.',
      en: 'A place where gravity does not even let light escape.',
    },
    minutes: 4,
    paragraphs: [
      {
        fa: 'سیاه‌چاله ناحیه‌ای از فضاست که گرانش آن چنان نیرومند است که هیچ‌چیز، حتی نور، نمی‌تواند از آن فرار کند. مرزش «افق رویداد» نام دارد.',
        en: 'A black hole is a region of space where gravity is so strong that nothing, not even light, can escape. Its boundary is called the event horizon.',
      },
      {
        fa: 'بیشتر سیاه‌چاله‌های شناخته‌شده از فروپاشی ستاره‌های پرجرم در پایان عمرشان ساخته شده‌اند. در مرکز کهکشان‌ها هم سیاه‌چاله‌های ابرپرجرم با میلیون‌ها تا میلیاردها برابر جرم خورشید قرار دارد.',
        en: 'Most known black holes formed from the collapse of massive stars at the end of their lives. Most galaxies also host supermassive black holes, millions to billions of times the mass of the Sun.',
      },
      {
        fa: 'سیاه‌چاله‌ها نور را دفع نمی‌کنند بلکه در اطرافشان دیسکی از مادهٔ داغ و درخشان می‌چرخد. اولین تصویر مستقیم از چنین دیسکی در سال ۲۰۱۹ منتشر شد.',
        en: 'Black holes do not repel light; instead a disk of hot, glowing matter swirls around them. The first direct image of such a disk was published in 2019.',
      },
    ],
    fact: {
      fa: 'اگر خورشید به سیاه‌چاله تبدیل می‌شد، زمین بدون تغییر مدار به گرد آن می‌چرخید؛ چون جرم همان است و گرانش در فاصله‌های دور فرقی نمی‌کند.',
      en: 'If the Sun became a black hole, Earth would keep the same orbit; the mass is the same and gravity far away does not change.',
    },
  },
  {
    id: 'galaxies',
    icon: '🌠',
    iconName: 'galaxy',
    title: { fa: 'کهکشان‌ها', en: 'Galaxies' },
    summary: {
      fa: 'شهرهای ستاره‌ای با شکل‌های مارپیچی، بیضوی و نامنظم.',
      en: 'Star cities in spiral, elliptical and irregular shapes.',
    },
    minutes: 3,
    paragraphs: [
      {
        fa: 'کهکشان مجموعه‌ای از میلیون‌ها تا هزاران میلیارد ستاره، گاز، غبار و مادهٔ تاریک است که با گرانش کنار هم مانده‌اند. کهکشان ما، راه شیری، یک کهکشان مارپیچی است.',
        en: 'A galaxy is a collection of millions to hundreds of billions of stars, gas, dust and dark matter held together by gravity. Our galaxy, the Milky Way, is a spiral galaxy.',
      },
      {
        fa: 'خورشید در یکی از بازوهای راه شیری، حدود ۲۶ هزار سال نوری از مرکز کهکشان قرار دارد و هر ۲۳۰ میلیون سال یک بار گرد مرکز می‌چرخد.',
        en: 'The Sun sits in one of the Milky Way’s arms, about 26,000 light-years from the center, and orbits it once every 230 million years.',
      },
      {
        fa: 'کهکشان‌ها با هم برخورد می‌کنند و در طول میلیاردها سال به هم می‌پیوندند. کهکشان آندرومدا در حدود ۴٫۵ میلیارد سال دیگر به راه شیری نزدیک و با آن ادغام می‌شود.',
        en: 'Galaxies collide and merge over billions of years. The Andromeda galaxy will approach and merge with the Milky Way in about 4.5 billion years.',
      },
    ],
    fact: {
      fa: 'در آسمان شبِ تاریک و دور از شهر، نواری شیری‌رنگ می‌بینی که همان صفحهٔ کهکشان خودمان است.',
      en: 'In a dark night sky far from cities, a milky band is the disk of our own galaxy seen from inside.',
    },
  },
  {
    id: 'universe',
    icon: '🌐',
    iconName: 'globe',
    title: { fa: 'ساختار جهان', en: 'Structure of the universe' },
    summary: {
      fa: 'از انفجار بزرگ تا تارعنکبوت کیهانی.',
      en: 'From the Big Bang to the cosmic web.',
    },
    minutes: 4,
    paragraphs: [
      {
        fa: 'جهان حدود ۱۳٫۸ میلیارد سال پیش در وضعیتی بسیار داغ و چگال آغاز شد و از آن زمان در حال گسترش است. به این آغاز «انفجار بزرگ» می‌گویند.',
        en: 'The universe started about 13.8 billion years ago in a very hot, dense state and has been expanding since. This beginning is called the Big Bang.',
      },
      {
        fa: 'ماده در بزرگ‌ترین مقیاس‌ها به شکل رشته‌ها و دیواره‌هایی از کهکشان‌ها چیده شده است. بین این رشته‌ها فضاهای خالی پهناوری قرار دارد؛ ساختاری شبیه تارعنکبوت به نام «شبکهٔ کیهانی».',
        en: 'On the largest scales matter forms threads and walls of galaxies with vast empty spaces between them — a spider-web-like structure called the cosmic web.',
      },
      {
        fa: 'مادهٔ معمولی — همان چیزی که ستاره‌ها، سیاره‌ها و ما را ساخته — تنها حدود ۵ درصد جهان است. حدود ۲۷ درصد مادهٔ تاریک و ۶۸ درصد انرژی تاریک است که ما هنوز ماهیت هیچ‌کدام را نمی‌دانیم.',
        en: 'Ordinary matter — the stuff of stars, planets and us — is only about 5% of the universe. About 27% is dark matter and 68% is dark energy; we still do not know the nature of either.',
      },
    ],
    fact: {
      fa: 'جهان نه فقط در حال بزرگ‌تر شدن است، بلکه انبساط آن شتاب هم دارد؛ این را انرژی تاریک ایجاد می‌کند.',
      en: 'The universe is not only expanding; its expansion is accelerating, driven by dark energy.',
    },
  },
  {
    id: 'space-physics',
    icon: '🧮',
    iconName: 'atom',
    title: { fa: 'مفاهیم پایهٔ فیزیک فضا', en: 'Basics of space physics' },
    summary: {
      fa: 'گرانش، مدار، سرعت نور و نسبیت به زبان ساده.',
      en: 'Gravity, orbits, the speed of light and relativity in simple words.',
    },
    minutes: 4,
    paragraphs: [
      {
        fa: 'هر جسمی که جرم دارد، جسم دیگر را به سمت خود می‌کشد؛ این همان گرانش است. ماه دور زمین و زمین دور خورشید می‌چرخد چون سرعت جانبی آن‌ها دقیقاً باعث می‌شود مدام «به سمت جلو بیفتند» بدون آنکه به مرکز برسند.',
        en: 'Every object with mass pulls other objects toward it; that is gravity. The Moon orbits Earth and Earth orbits the Sun because their sideways speed keeps them falling forward without reaching the center.',
      },
      {
        fa: 'نور سریع‌ترین چیز شناخته‌شده در جهان است و در خلأ حدود ۳۰۰ هزار کیلومتر بر ثانیه حرکت می‌کند. بنابراین هر چه دورتر را ببینیم، گذشتهٔ دورتر را می‌بینیم.',
        en: 'Light is the fastest thing known and travels at about 300,000 km/s in vacuum. So the farther we look, the further back in time we see.',
      },
      {
        fa: 'نسبیت عام اینشتین می‌گوید گرانش خمیدگی فضا-زمان است. جرم بزرگ مثل سیاره یا ستاره، بستر فضا-زمان را مانند توپ سنگین روی یک پردهٔ کشیده گود می‌کند و مسیر اجسام کوچک‌تر را تغییر می‌دهد.',
        en: 'Einstein’s general relativity says gravity is the curvature of spacetime. A large mass like a planet or star dents spacetime like a heavy ball on a stretched sheet and bends the paths of smaller objects.',
      },
      {
        fa: 'در ایستگاه فضایی، فضانوردان بی‌وزن نیستند؛ آن‌ها و ایستگاه با هم در حال «سقوط آزاد» به دور زمین‌اند و به همین دلیل حس بی‌وزنی می‌کنند.',
        en: 'Astronauts on the space station are not weightless; they and the station are in free fall around Earth, which is why they feel weightless.',
      },
    ],
    fact: {
      fa: 'زمان در میدان گرانش قوی‌تر کندتر می‌گذرد؛ ساعت‌های ماهواره‌های GPS هر روز باید این تفاوت را تصحیح کنند تا موقعیت‌یابی درست بماند.',
      en: 'Time runs slower in stronger gravity; GPS satellite clocks correct for this every day so positioning stays accurate.',
    },
  },
];

export function lessonText(lesson: Lesson, lang: Lang): { title: string; summary: string; paragraphs: string[]; fact: string } {
  return {
    title: lesson.title[lang],
    summary: lesson.summary[lang],
    paragraphs: lesson.paragraphs.map((p) => p[lang]),
    fact: lesson.fact[lang],
  };
}
