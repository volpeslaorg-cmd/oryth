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


const MORE_QUESTIONS: Record<string, Array<{ fa: QuizQuestion; en: QuizQuestion }>> = {
  "solar-system": [
    { fa: { q: "چرا سیاره‌ها به خورشید برخورد نمی‌کنند؟", options: ["سرعت جانبی دارند و پیوسته در سقوط مداری‌اند","گرانش خورشید وجود ندارد","فضا آن‌ها را نگه می‌دارد","مدارها کاملاً بی‌حرکت‌اند"], answer: 0 }, en: { q: "Why do planets not fall straight into the Sun?", options: ["Their sideways motion keeps them in orbit","The Sun has no gravity","Space holds them up","Their orbits are motionless"], answer: 0 } },
    { fa: { q: "کدام سیاره بیشترین جرم را در منظومهٔ شمسی دارد؟", options: ["زمین","مریخ","مشتری","زهره"], answer: 2 }, en: { q: "Which planet has the greatest mass in the Solar System?", options: ["Earth","Mars","Jupiter","Venus"], answer: 2 } },
    { fa: { q: "کمربند سیارکی اصلی میان مدار کدام دو سیاره است؟", options: ["عطارد و زهره","مریخ و مشتری","زحل و اورانوس","زمین و مریخ"], answer: 1 }, en: { q: "The main asteroid belt lies between the orbits of which planets?", options: ["Mercury and Venus","Mars and Jupiter","Saturn and Uranus","Earth and Mars"], answer: 1 } },
    { fa: { q: "یک واحد نجومی تقریباً برابر چیست؟", options: ["فاصلهٔ زمین تا خورشید","فاصلهٔ زمین تا ماه","قطر خورشید","فاصلهٔ خورشید تا مشتری"], answer: 0 }, en: { q: "One astronomical unit is approximately what?", options: ["The Earth–Sun distance","The Earth–Moon distance","The Sun’s diameter","The Sun–Jupiter distance"], answer: 0 } }
  ],
  "stars": [
    { fa: { q: "رنگ یک ستاره بیشتر از همه به چه چیزی وابسته است؟", options: ["فاصله‌اش از زمین","دمای سطحی آن","تعداد سیاره‌هایش","سرعت چرخش زمین"], answer: 1 }, en: { q: "What does a star’s color mainly depend on?", options: ["Its distance from Earth","Its surface temperature","The number of its planets","Earth’s rotation speed"], answer: 1 } },
    { fa: { q: "ستاره‌ها انرژی خود را در مرحلهٔ اصلی زندگی از چه فرایندی می‌گیرند؟", options: ["سوختن شیمیایی","همجوشی هسته‌ای","بازتاب نور","اصطکاک با فضا"], answer: 1 }, en: { q: "What powers a star during its main lifetime?", options: ["Chemical burning","Nuclear fusion","Reflected light","Friction with space"], answer: 1 } },
    { fa: { q: "خورشید از نظر ردهٔ طیفی چه نوع ستاره‌ای است؟", options: ["کوتولهٔ سرخ","ستارهٔ نوترونی","کوتولهٔ زردِ ردهٔ G","غول آبی"], answer: 2 }, en: { q: "What spectral type is the Sun?", options: ["Red dwarf","Neutron star","G-type yellow dwarf","Blue giant"], answer: 2 } },
    { fa: { q: "چرا ستاره‌های پرجرم معمولاً عمر کوتاه‌تری دارند؟", options: ["سوخت خود را سریع‌تر مصرف می‌کنند","نور تولید نمی‌کنند","گرانش ندارند","از ابتدا سردند"], answer: 0 }, en: { q: "Why do massive stars usually have shorter lifetimes?", options: ["They consume their fuel faster","They produce no light","They have no gravity","They start out cold"], answer: 0 } }
  ],
  "star-birth": [
    { fa: { q: "مواد اصلی سحابی‌های مولکولی چیست؟", options: ["گاز و غبار","فلز جامد خالص","سنگ‌های سیاره‌ای","پلاسما بدون اتم"], answer: 0 }, en: { q: "What are molecular nebulae mainly made of?", options: ["Gas and dust","Pure solid metal","Planetary rocks","Plasma with no atoms"], answer: 0 } },
    { fa: { q: "با فروپاشی گرانشی ابر، دمای مرکز پیش‌ستاره چه می‌شود؟", options: ["کاهش می‌یابد","افزایش می‌یابد","ثابت می‌ماند","به صفر می‌رسد"], answer: 1 }, en: { q: "What happens to a protostar’s central temperature during gravitational collapse?", options: ["It decreases","It increases","It stays constant","It reaches zero"], answer: 1 } },
    { fa: { q: "دیسک پیش‌سیاره‌ای از چه چیزی تشکیل می‌شود؟", options: ["مواد باقی‌مانده در حال چرخش پیرامون ستارهٔ جوان","فقط نور ستاره","هستهٔ آهنی سیاره","گازهای جو زمین"], answer: 0 }, en: { q: "What forms a protoplanetary disk?", options: ["Leftover material rotating around a young star","Only starlight","A planet’s iron core","Earth’s atmospheric gases"], answer: 0 } },
    { fa: { q: "همجوشی هیدروژن به هلیوم چه چیزی آزاد می‌کند؟", options: ["انرژی","اکسیژن آزاد","گرانش منفی","غبار"], answer: 0 }, en: { q: "What does hydrogen fusion into helium release?", options: ["Energy","Free oxygen","Negative gravity","Dust"], answer: 0 } }
  ],
  "black-holes": [
    { fa: { q: "مرز بی‌بازگشت سیاه‌چاله چه نام دارد؟", options: ["دیسک غبار","افق رویداد","تاج خورشیدی","مدار پایدار"], answer: 1 }, en: { q: "What is the black hole’s point-of-no-return boundary called?", options: ["Dust disk","Event horizon","Solar corona","Stable orbit"], answer: 1 } },
    { fa: { q: "آیا سیاه‌چاله از فاصلهٔ دور همه‌چیز را می‌مکد؟", options: ["بله، هر چیزی را از هر فاصله می‌بلعد","نه؛ گرانشش در فاصلهٔ دور مانند جرم هم‌اندازهٔ دیگر است","فقط در روز این کار را می‌کند","فقط نور را می‌کشد"], answer: 1 }, en: { q: "Does a black hole suck in everything from far away?", options: ["Yes, it swallows everything at any distance","No; far away its gravity is like any object of equal mass","Only during daytime","It only pulls light"], answer: 1 } },
    { fa: { q: "چه چیزی می‌تواند وجود سیاه‌چاله را آشکار کند؟", options: ["اثر گرانشی و تابش گاز داغ پیرامون آن","صدای آن","رنگ سطح جامدش","سایهٔ آن روی زمین"], answer: 0 }, en: { q: "What can reveal a black hole’s presence?", options: ["Its gravitational effects and radiation from hot nearby gas","Its sound","The color of its solid surface","Its shadow on Earth"], answer: 0 } },
    { fa: { q: "سیاه‌چالهٔ ستاره‌ای معمولاً از چه چیزی شکل می‌گیرد؟", options: ["فروپاشی هستهٔ ستارهٔ بسیار پرجرم","تبخیر یک سیاره","برخورد دو قمر کوچک","خاموش شدن یک کوتولهٔ سفید معمولی"], answer: 0 }, en: { q: "A stellar-mass black hole usually forms from what?", options: ["Collapse of a very massive star’s core","Evaporation of a planet","Collision of two small moons","A normal white dwarf cooling down"], answer: 0 } }
  ],
  "galaxies": [
    { fa: { q: "راه شیری چه نوع کهکشانی است؟", options: ["مارپیچی میله‌ای","بیضوی کامل","نامنظم بدون ساختار","کهکشان حلقوی"], answer: 0 }, en: { q: "What type of galaxy is the Milky Way?", options: ["Barred spiral","Perfectly elliptical","Structureless irregular","Ring galaxy"], answer: 0 } },
    { fa: { q: "خورشید در کدام بخش راه شیری قرار دارد؟", options: ["مرکز دقیق کهکشان","یکی از بازوهای مارپیچی، در فاصله از مرکز","بیرون کهکشان","هالهٔ بسیار دور"], answer: 1 }, en: { q: "Where is the Sun located in the Milky Way?", options: ["At the exact galactic center","In a spiral arm, away from the center","Outside the galaxy","In the distant halo"], answer: 1 } },
    { fa: { q: "مادهٔ تاریک را عمدتاً از چه راهی شناسایی می‌کنیم؟", options: ["اثر گرانشی آن","درخشش مرئی آن","صدای آن","بوی آن"], answer: 0 }, en: { q: "How is dark matter mainly detected?", options: ["Through its gravitational effects","By its visible glow","By its sound","By its smell"], answer: 0 } },
    { fa: { q: "سال نوری واحد اندازه‌گیری چیست؟", options: ["زمان","فاصله","جرم","دما"], answer: 1 }, en: { q: "A light-year is a unit of what?", options: ["Time","Distance","Mass","Temperature"], answer: 1 } }
  ],
  "universe": [
    { fa: { q: "تابش زمینهٔ کیهانی به چه دوره‌ای مربوط است؟", options: ["زمانی که جهان برای نخستین بار برای نور شفاف شد","پایان عمر خورشید","شکل‌گیری زمین","انفجار یک ستاره"], answer: 0 }, en: { q: "The cosmic microwave background comes from which era?", options: ["When the universe first became transparent to light","The end of the Sun’s life","Earth’s formation","A stellar explosion"], answer: 0 } },
    { fa: { q: "سن تقریبی جهان چقدر است؟", options: ["۱۳٫۸ میلیارد سال","۴٫۵ میلیارد سال","۱۰۰ میلیون سال","یک تریلیون سال"], answer: 0 }, en: { q: "What is the approximate age of the universe?", options: ["13.8 billion years","4.5 billion years","100 million years","One trillion years"], answer: 0 } },
    { fa: { q: "حفره‌های کیهانی (voids) چه هستند؟", options: ["ناحیه‌های بسیار کم‌تراکم میان رشته‌های کهکشانی","سیاه‌چاله‌های غول‌پیکر","فضای داخل ستاره‌ها","مدار سیاره‌ها"], answer: 0 }, en: { q: "What are cosmic voids?", options: ["Very underdense regions between galaxy filaments","Giant black holes","The interiors of stars","Planetary orbits"], answer: 0 } },
    { fa: { q: "چرا نور کهکشان‌های دور به سرخ‌گرایی دچار می‌شود؟", options: ["کشیده شدن طول موج نور بر اثر انبساط فضا","کم شدن جرم کهکشان","خاموش شدن ستاره‌ها","بازتاب نور از زمین"], answer: 0 }, en: { q: "Why is light from distant galaxies redshifted?", options: ["Its wavelength is stretched by cosmic expansion","The galaxy loses mass","Its stars switch off","Light reflects from Earth"], answer: 0 } }
  ],
  "space-physics": [
    { fa: { q: "در مدار نزدیک زمین، نیروی اصلی خم‌کنندهٔ مسیر ماهواره چیست؟", options: ["گرانش زمین","نیروی باد","مغناطیس ماه","اصطکاک هوا"], answer: 0 }, en: { q: "What mainly bends a satellite’s path in low Earth orbit?", options: ["Earth’s gravity","Wind force","The Moon’s magnetism","Air friction"], answer: 0 } },
    { fa: { q: "چرا فضانوردان در ایستگاه فضایی شناور به نظر می‌رسند؟", options: ["ایستگاه و فضانورد با هم در سقوط آزادند","گرانش زمین کاملاً صفر است","فضانوردان جرم ندارند","هوا آن‌ها را بالا می‌برد"], answer: 0 }, en: { q: "Why do astronauts appear to float inside a space station?", options: ["They and the station are in continuous free fall together","Earth’s gravity is exactly zero","Astronauts have no mass","Air pushes them upward"], answer: 0 } },
    { fa: { q: "سرعت نور در خلأ تقریباً چقدر است؟", options: ["۳۰۰ هزار کیلومتر بر ثانیه","۳۰۰ کیلومتر بر ثانیه","۳۰ میلیون کیلومتر بر ثانیه","۳۰۰۰ متر بر ثانیه"], answer: 0 }, en: { q: "What is the speed of light in vacuum, approximately?", options: ["300,000 kilometers per second","300 kilometers per second","30 million kilometers per second","3,000 meters per second"], answer: 0 } },
    { fa: { q: "طبق نسبیت خاص، برای ناظری که نسبت به ساعت حرکت می‌کند چه رخ می‌دهد؟", options: ["زمان نسبت به ناظر ساکن می‌تواند کندتر بگذرد","زمان همیشه سریع‌تر می‌شود","جرم ناپدید می‌شود","نور متوقف می‌شود"], answer: 0 }, en: { q: "According to special relativity, what can happen to a moving clock?", options: ["It can run slower relative to a stationary observer","Time always speeds up","Mass disappears","Light stops"], answer: 0 } }
  ]
};

export function quizFor(lessonId: string, lang: Lang): QuizQuestion[] {
  const list = [...(QUIZZES_TEXT[lessonId] ?? []), ...(EXTRA_QUESTIONS[lessonId] ?? []), ...(MORE_QUESTIONS[lessonId] ?? [])];
  return list.map((q) => q[lang]);
}

/** سازگاری: نسخهٔ فارسی همهٔ آزمون‌ها */
export const QUIZZES: Record<string, QuizQuestion[]> = Object.fromEntries(
  Object.entries(QUIZZES_TEXT).map(([id, list]) => [id, list.map((q) => q.fa)]),
);
