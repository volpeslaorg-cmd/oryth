import { useMemo, useState } from 'react';
import { useApp } from '../state';
import { LESSONS, lessonText } from '../lib/lessons';
import { quizFor, type QuizQuestion } from '../lib/quizzes';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';

type Phase = 'reading' | 'final' | 'passed';


const LESSON_IMAGES: Record<string, { src: string; caption: string; alt: { fa: string; en: string } }> = {
  'solar-system': {
    src: '/images/astronomy/solar-system.jpg',
    caption: 'Solar System Montage · NASA/JPL',
    alt: { fa: 'تصویر سیاره‌های منظومهٔ شمسی ثبت‌شده با فضاپیماهای ناسا', en: 'NASA spacecraft images of Solar System planets' },
  },
  stars: {
    src: '/images/astronomy/westerlund-2.png',
    caption: 'Westerlund 2 · NASA/ESA/Hubble',
    alt: { fa: 'خوشهٔ ستاره‌ای جوان و درخشان و سحابی اطراف آن', en: 'Young star cluster Westerlund 2 and its surrounding nebula' },
  },
  'star-birth': {
    src: '/images/astronomy/pillars-of-creation.png',
    caption: 'Pillars of Creation · NASA/ESA/Hubble',
    alt: { fa: 'ستون‌های آفرینش؛ ابرهای گاز و غبار در ناحیهٔ ستاره‌زایی', en: 'Pillars of Creation, clouds of gas and dust in a star-forming region' },
  },
  'black-holes': {
    src: '/images/astronomy/black-holes.jpg',
    caption: 'Tale of Two Black Holes · NASA/NuSTAR/Hubble',
    alt: { fa: 'تصویر چندطول‌موجی از دو سیاه‌چالهٔ کلان‌جرم در کهکشان‌های در حال برخورد', en: 'Multiwavelength view of two supermassive black holes in colliding galaxies' },
  },
  galaxies: {
    src: '/images/astronomy/m81-galaxy.jpg',
    caption: 'M81 Galaxy · NASA/JPL-Caltech',
    alt: { fa: 'کهکشان مارپیچی مسیه ۸۱ در نور فروسرخ', en: 'Spiral galaxy Messier 81 in infrared light' },
  },
  universe: {
    src: '/images/astronomy/hubble-deep-field.png',
    caption: 'Hubble Ultra Deep Field · NASA/ESA',
    alt: { fa: 'میدان ژرف هابل؛ هزاران کهکشان دوردست در یک ناحیهٔ کوچک آسمان', en: 'Hubble Ultra Deep Field showing thousands of distant galaxies' },
  },
  'space-physics': {
    src: '/images/astronomy/solar-system.jpg',
    caption: 'Solar System Montage · NASA/JPL',
    alt: { fa: 'سیاره‌های منظومهٔ شمسی؛ نمونه‌هایی از حرکت مداری اجرام', en: 'Solar System planets, examples of objects moving in orbit' },
  },
};

function LessonImage({ image, lang }: { image: (typeof LESSON_IMAGES)[string]; lang: 'fa' | 'en' }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="astro-image">
      {!failed ? (
        <img
          src={image.src}
          alt={image.alt[lang]}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="astro-image-fallback" role="img" aria-label={image.alt[lang]}>
          <span className="astro-image-fallback-stars" aria-hidden="true">✦　·　✧　　·　✦</span>
          <span className="astro-image-fallback-title">{lang === 'fa' ? 'تصویر نجومی در دسترس نیست' : 'Astronomy image unavailable'}</span>
          <span className="astro-image-fallback-caption">{image.caption}</span>
        </div>
      )}
      <figcaption>{image.caption} · NASA</figcaption>
    </figure>
  );
}

const TEACHER_NOTES: Record<string, { fa: string[]; en: string[] }> = {
  'solar-system': {
    fa: [
      'جرم زیاد خورشید باعث می‌شود گرانش آن بر حرکت سیاره‌ها غالب باشد. سیاره‌ها در مدارند چون هم‌زمان سرعت رو به جلو دارند و گرانش مسیرشان را خم می‌کند.',
      'سیاره‌های سنگی سطح جامد دارند؛ اما غول‌های بیرونی عمدتاً از گازها و مواد فرّار ساخته شده‌اند. به همین دلیل چگالی، اندازه و جو آن‌ها با زمین فرق دارد.',
      'سرعت نور بسیار زیاد است، اما فاصله‌های کیهانی آن‌قدر بزرگ‌اند که حتی نور هم برای پیمودن آن‌ها زمان لازم دارد.',
      'این مقایسه فقط برای فهم مقیاس است؛ فاصلهٔ واقعی اجرام بسیار بزرگ‌تر از چیزی است که در یک تصویر معمولی می‌توان نشان داد.',
    ],
    en: [
      'The Sun contains most of the system’s mass, so its gravity dominates planetary motion. Planets keep moving forward while gravity continually bends their paths.',
      'Rocky planets have solid surfaces, while the outer giants contain mostly gases and volatile materials. That is why their density, size and atmospheres differ from Earth.',
      'Light is extremely fast, yet cosmic distances are so large that even light needs time to cross them.',
      'This scale comparison is only a mental model; real astronomical distances are difficult to represent in an ordinary picture.',
    ],
  },
  stars: {
    fa: [
      'گرانش ابر را به درون می‌فشارد و فشار و دما بالا می‌رود. وقتی شرایط مرکز مناسب شود، همجوشی انرژی آزاد می‌کند و ستاره به تعادل می‌رسد.',
      'در ستاره‌های هم‌جرم خورشید، فشار رو به بیرونِ ناشی از انرژی هسته‌ای با کشش گرانش مقابله می‌کند. این تعادل، ستاره را برای مدت طولانی پایدار نگه می‌دارد.',
      'جرم اولیه تعیین می‌کند هستهٔ ستاره تا چه اندازه فشرده شود؛ به همین دلیل همهٔ ستاره‌ها پایان یکسانی ندارند.',
      'عناصر سنگین ساخته‌شده در ستاره‌ها و انفجارهای ستاره‌ای وارد فضای میان‌ستاره‌ای می‌شوند و بعدها در ساخت نسل‌های تازهٔ ستاره و سیاره نقش دارند.',
    ],
    en: [
      'Gravity compresses the cloud, raising its pressure and temperature. When the core becomes hot enough, fusion releases energy and the star approaches balance.',
      'In a Sun-like star, outward pressure from nuclear energy counters gravity. This balance keeps the star stable for a long time.',
      'The star’s original mass determines how tightly its core can be compressed, which is why stars do not all end in the same way.',
      'Heavy elements made in stars and stellar explosions spread into space and later become part of new stars and planets.',
    ],
  },
  'star-birth': {
    fa: [
      'سحابی مولکولی فقط یک ابر معمولی نیست؛ ناحیه‌ای بسیار سرد و متراکم است که مواد اولیهٔ ستاره‌ها را در خود دارد. گرانش می‌تواند بخش‌هایی از آن را ناپایدار کند.',
      'با کوچک شدن ابر، طبق پایستگی تکانهٔ زاویه‌ای چرخش سریع‌تر می‌شود؛ شبیه اسکیت‌بازی که دست‌هایش را جمع می‌کند. برخورد ذرات نیز به شکل‌گیری دیسک کمک می‌کند.',
      'پیش‌ستاره هنوز مثل یک ستارهٔ بالغ انرژی خود را از همجوشی پایدار نمی‌گیرد. آغاز همجوشی هیدروژن نشانهٔ ورود آن به مرحلهٔ اصلی زندگی ستاره‌ای است.',
      'سیاره‌ها یک‌باره ساخته نمی‌شوند؛ ذرات ریز در دیسک به هم می‌چسبند، توده‌های بزرگ‌تر می‌سازند و در زمان طولانی به اجرام سیاره‌ای تبدیل می‌شوند.',
    ],
    en: [
      'A molecular nebula is an extremely cold, dense cloud containing the raw material for stars. Gravity can make parts of it unstable and start collapse.',
      'As the cloud shrinks, conservation of angular momentum makes it spin faster, like a skater pulling in their arms. Collisions help form a disk.',
      'A protostar is not yet powered by stable hydrogen fusion like a mature star. Ignition of hydrogen fusion marks its arrival on the main sequence.',
      'Planets do not appear instantly: tiny grains stick together, form larger bodies and gradually grow into planetary objects.',
    ],
  },
  'black-holes': {
    fa: [
      'افق رویداد یک سطح فیزیکیِ جامد نیست؛ مرزی در فضا-زمان است. پس از عبور از آن، مسیرهای ممکن آینده به سوی درون سیاه‌چاله محدود می‌شوند.',
      'اگر هستهٔ ستارهٔ بسیار پرجرم پس از پایان سوخت نتواند در برابر گرانش مقاومت کند، ممکن است فروبپاشد و سیاه‌چاله بسازد. سیاه‌چاله‌های مرکز کهکشان‌ها احتمالاً تاریخچهٔ رشد پیچیده‌تری دارند.',
      'مادهٔ اطراف سیاه‌چاله هنگام چرخش و فشرده شدن اصطکاک و گرمای شدیدی تجربه می‌کند و می‌تواند تابش پرانرژی تولید کند؛ خود افق رویداد سطح نورانی نیست.',
      'اگر جرم خورشید بدون تغییر فقط در حجم بسیار کوچکی فشرده می‌شد، گرانش آن در مدار زمین تقریباً همان می‌ماند. تفاوت اصلی در نزدیکی جسم فشرده آشکار می‌شد.',
    ],
    en: [
      'The event horizon is not a solid surface. It is a boundary in spacetime beyond which all possible future paths lead inward.',
      'If the core of a very massive star cannot resist gravity after its fuel is exhausted, it may collapse into a black hole. Supermassive black holes have more complex growth histories.',
      'Gas orbiting and compressing near a black hole can become extremely hot and emit energetic radiation. The event horizon itself is not a glowing surface.',
      'If the Sun were compressed without changing its mass, Earth’s distant orbit would remain nearly the same. The dramatic differences appear close to the compact object.',
    ],
  },
  galaxies: {
    fa: [
      'گرانش ستاره‌ها، گاز و مادهٔ تاریک را در یک ساختار بزرگ نگه می‌دارد. مادهٔ تاریک نور نمی‌دهد، اما اثر گرانشی آن در حرکت ستاره‌ها و خم شدن نور دیده می‌شود.',
      'خورشید در مرکز راه شیری نیست؛ در یکی از بازوهای مارپیچی قرار دارد. منظومهٔ شمسی همراه خورشید به دور مرکز کهکشان حرکت می‌کند.',
      'برخورد کهکشان‌ها معمولاً به معنی برخورد مستقیم ستاره با ستاره نیست؛ فاصلهٔ میان ستاره‌ها بسیار زیاد است. گرانش، شکل کلی کهکشان‌ها را تغییر می‌دهد و گاز را فشرده می‌کند.',
      'نوری که امروز از یک کهکشان دور دریافت می‌کنیم، زمانی بسیار پیش‌تر از آن خارج شده است. تلسکوپ‌ها در واقع گذشتهٔ جهان را مشاهده می‌کنند.',
    ],
    en: [
      'Gravity holds stars, gas and dark matter in a large structure. Dark matter does not shine, but its gravitational influence appears in stellar motions and the bending of light.',
      'The Sun is not at the Milky Way’s center; it lies in one of its spiral arms. The Solar System travels around the galactic center with the Sun.',
      'Galaxy collisions rarely mean stars hit one another directly because stellar distances are enormous. Gravity reshapes galaxies and compresses their gas.',
      'Light received today from a distant galaxy left it long ago. Telescopes therefore let us observe the universe’s past.',
    ],
    },
  universe: {
    fa: [
      'انبساط جهان به معنی بزرگ شدن خودِ فضا در مقیاس‌های بزرگ است؛ لازم نیست جهان از یک نقطهٔ مرکزی درون فضای خالی پخش شود.',
      'شبکهٔ کیهانی از رشته‌ها و گره‌های پر از کهکشان تشکیل شده و میان آن‌ها حفره‌های عظیم قرار دارد. این الگو در اثر گرانش و رشد ساختارها شکل گرفته است.',
      'این درصدها برآوردهای کیهان‌شناسی امروزند. مادهٔ معمولی همان اتم‌هایی است که ستاره‌ها و بدن ما را می‌سازند؛ ماده و انرژی تاریک هنوز ماهیت کاملاً شناخته‌شده‌ای ندارند.',
      'شتاب انبساط از مشاهدهٔ ابرنواخترهای دور و شواهد کیهان‌شناختی دیگر به دست آمده است؛ نام «انرژی تاریک» فعلاً برچسبی برای توضیح این پدیده است، نه پاسخ نهایی به ماهیت آن.',
    ],
    en: [
      'Cosmic expansion means space itself grows on large scales; the universe does not need to spread from a central point into pre-existing empty space.',
      'The cosmic web contains filaments and dense nodes of galaxies, separated by enormous voids. Gravity and structure growth produce this pattern.',
      'These percentages are current cosmological estimates. Ordinary matter is made of atoms; the nature of dark matter and dark energy is still not fully understood.',
      'Accelerated expansion is inferred from distant supernovae and other cosmological evidence. “Dark energy” is currently a name for the phenomenon, not a final explanation of its nature.',
    ],
  },
  'space-physics': {
    fa: [
      'ماهواره گرانش زمین را تجربه می‌کند؛ سرعت افقی آن باعث می‌شود سطح زمین را مدام از دست بدهد و به جای برخورد، در مدار بماند. این همان سقوط آزاد پیوسته است.',
      'نور در خلأ سرعت ثابتی دارد. چون فاصلهٔ خورشید تا زمین حدود ۱۵۰ میلیون کیلومتر است، نور آن تقریباً ۸ دقیقه و ۲۰ ثانیه در راه است.',
      'در نسبیت عام، جرم و انرژی هندسهٔ فضا-زمان را تغییر می‌دهند و اجسام در این هندسه مسیرهای طبیعی خود را دنبال می‌کنند. تشبیه پارچه فقط یک تصویر ساده‌ساز است.',
      'فضانورد و ایستگاه هر دو با هم سقوط می‌کنند؛ چون هر دو شتاب گرانشی تقریباً یکسانی دارند، فضانورد نسبت به ایستگاه احساس شناوری می‌کند.',
    ],
    en: [
      'A satellite still feels Earth’s gravity. Its sideways speed makes it continually miss the surface, remaining in orbit through continuous free fall.',
      'Light travels at a constant speed in vacuum. Since Earth is about 150 million kilometers from the Sun, sunlight takes roughly 8 minutes and 20 seconds to arrive.',
      'In general relativity, mass and energy change spacetime geometry, and objects follow natural paths in that geometry. The stretched-sheet analogy is only a simplified picture.',
      'Astronauts and the station fall together. Because they share nearly the same gravitational acceleration, astronauts feel as if they are floating.',
    ],
  },
};

function QuizPanel({
  questions,
  answers,
  onAnswer,
  submitted,
  onSubmit,
  title,
  buttonLabel,
  lang,
  score,
  passing,
  resultLabel,
}: {
  questions: QuizQuestion[];
  answers: Record<number, number>;
  onAnswer: (question: number, option: number) => void;
  submitted: boolean;
  onSubmit: () => void;
  title: string;
  buttonLabel: string;
  lang: 'fa' | 'en';
  score?: number;
  passing?: boolean;
  resultLabel?: string;
}) {
  return (
    <section className="card astro-quiz">
      <div className="astro-quiz-head">
        <span className="astro-step-icon"><Icon name="brain" size={18} /></span>
        <div className="grow">
          <p className="strong">{title}</p>
          <p className="tiny muted">{lang === 'fa' ? 'پاسخ هر سؤال را انتخاب کن؛ انتخابت همان لحظه مشخص می‌شود.' : 'Choose an answer for each question. Your selection is highlighted immediately.'}</p>
        </div>
      </div>
      {questions.map((question, qi) => (
        <div className="quiz-q astro-question" key={qi}>
          <p className="small strong">{num(qi + 1, lang)}. {question.q}</p>
          {question.options.map((option, oi) => {
            const selected = answers[qi] === oi;
            const correct = submitted && oi === question.answer;
            const wrong = submitted && selected && oi !== question.answer;
            const className = ['quiz-opt', selected ? 'selected' : '', correct ? 'picked-right' : '', wrong ? 'picked-wrong' : ''].filter(Boolean).join(' ');
            return (
              <button
                key={oi}
                type="button"
                className={className}
                aria-pressed={selected}
                disabled={submitted}
                onClick={() => onAnswer(qi, oi)}
              >
                <span className="astro-option-mark">{selected ? '●' : '○'}</span>
                <span>{option}</span>
                {correct && <Icon name="check-circle" size={16} />}
                {wrong && <Icon name="x-circle" size={16} />}
              </button>
            );
          })}
        </div>
      ))}
      {!submitted ? (
        <button type="button" className="btn btn-primary btn-block" disabled={questions.some((_, i) => answers[i] === undefined)} onClick={onSubmit}>
          {buttonLabel}
        </button>
      ) : (
        <div className={passing ? 'astro-result passed' : 'astro-result retry'}>
          <strong>{resultLabel}</strong>
          {score !== undefined && <span>{lang === 'fa' ? 'امتیاز: ' : 'Score: '}{num(score, lang)}٪</span>}
        </div>
      )}
    </section>
  );
}

export default function Astronomy({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const [openId, setOpenId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('reading');
  const [pageIndex, setPageIndex] = useState(0);
  const [finalAnswers, setFinalAnswers] = useState<Record<number, number>>({});
  const [finalSubmitted, setFinalSubmitted] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);

  const read = useMemo(() => new Set(app.data.planet.lessonsRead), [app.data.planet.lessonsRead]);
  const lessonIndex = LESSONS.findIndex((item) => item.id === openId);
  const lesson = lessonIndex >= 0 ? LESSONS[lessonIndex] : null;
    const unlocked = (itemIndex: number) => {
    if (itemIndex === 0) return true;
    const prior = LESSONS[itemIndex - 1];
    return read.has(prior.id) && (app.data.planet.quizScores[prior.id] ?? 0) >= 75;
  };
  const passed = lesson ? read.has(lesson.id) && (app.data.planet.quizScores[lesson.id] ?? 0) >= 75 : false;

  // Astronomy is intentionally unavailable until its next release.
  return (
    <div className="page astro-course">
      <PageHeader title={lang === 'fa' ? 'نجوم' : 'Astronomy'} onBack={onBack} />
      <section className="card astro-intro" style={{ textAlign: 'center', padding: 28 }}>
        <Icon name="lock" size={34} color="var(--accent)" />
        <h2 style={{ marginTop: 12 }}>{lang === 'fa' ? 'به‌زودی...' : 'Coming soon...'}</h2>
        <p className="tiny muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
          {lang === 'fa' ? 'بخش نجوم در حال آماده‌سازی است و در نسخه‌ای آینده فعال خواهد شد.' : 'The Astronomy section is being prepared and will return in a future release.'}
        </p>
      </section>
    </div>
  );

  if (!lesson) return null;

  const openLesson = (id: string) => {
    setOpenId(id);
    setPageIndex(0);
    setFinalAnswers({});
    setFinalSubmitted(false);
    setFinalScore(null);
    setPhase('reading');
  };

  {
    const activeLesson = lesson;
    const text = lessonText(activeLesson, lang);
    const image = LESSON_IMAGES[activeLesson.id];
    const questions = quizFor(activeLesson.id, lang);
    const pageCount = text.paragraphs.length + 1;
    const pageText = pageIndex < text.paragraphs.length ? text.paragraphs[pageIndex] : text.fact;
    const isFactPage = pageIndex === text.paragraphs.length;
    const scoreAnswers = (answers: Record<number, number>) =>
      questions.filter((question, index) => answers[index] === question.answer).length;
    const finalCorrect = scoreAnswers(finalAnswers);
    const finalPct = questions.length ? Math.round((finalCorrect / questions.length) * 100) : 0;

    const backToCourse = () => setOpenId(null);
    const completeFinal = () => {
      setFinalSubmitted(true);
      setFinalScore(finalPct);
      app.saveQuizScore(activeLesson.id, finalPct);
      if (finalPct >= 75) {
        app.completeLesson(activeLesson.id, text.title);
        setPhase('passed');
        app.notify(lang === 'fa' ? 'آفرین! این درس را با موفقیت گذراندی.' : 'Great work! Lesson completed.');
      } else {
        setPhase('final');
        app.notify(lang === 'fa' ? 'هنوز به حدنصاب نرسیدی؛ درس را دوباره مرور کن.' : 'Not quite there yet. Review the lesson and try again.');
      }
    };

    return (
      <div className="page astro-course">
        <PageHeader
          title={text.title}
          sub={lang === 'fa' ? `درس ${num(lessonIndex + 1, lang)} از ${num(LESSONS.length, lang)}` : `Lesson ${lessonIndex + 1} of ${LESSONS.length}`}
          onBack={backToCourse}
        />
        <div className="astro-progress">
          <div className="row between tiny muted">
            <span>{phase === 'final' ? (lang === 'fa' ? 'آزمون پایانی' : 'Final exam') : phase === 'passed' ? (lang === 'fa' ? 'درس با موفقیت گذرانده شد' : 'Lesson passed') : (lang === 'fa' ? 'مطالعهٔ درس' : 'Lesson reading')}</span>
            <span>{phase === 'reading' ? `${num(pageIndex + 1, lang)} / ${num(pageCount, lang)}` : passed ? (lang === 'fa' ? 'قبول‌شده' : 'Passed') : ''}</span>
          </div>
          <div className="bar"><span style={{ width: `${phase === 'reading' ? ((pageIndex + 1) / pageCount) * 100 : phase === 'passed' ? 100 : 0}%` }} /></div>
        </div>

        {phase === 'reading' && (
          <>
            <section className="card astro-reading">
              <div className="astro-reading-top">
                <span className="astro-kicker">{isFactPage ? (lang === 'fa' ? 'نکتهٔ تکمیلی' : 'A useful fact') : (lang === 'fa' ? `بخش ${num(pageIndex + 1, lang)}` : `Part ${pageIndex + 1}`)}</span>
                <span className="tiny muted">{lang === 'fa' ? `صفحهٔ ${num(pageIndex + 1, lang)} از ${num(pageCount, lang)}` : `Page ${pageIndex + 1} of ${pageCount}`}</span>
              </div>
              {image && <LessonImage key={activeLesson.id} image={image} lang={lang} />}
              <h2 className="astro-reading-title">{isFactPage ? (lang === 'fa' ? 'این را هم به خاطر بسپار' : 'Remember this') : text.title}</h2>
              <p className="astro-reading-text">{pageText}</p>
              <p className="astro-teacher-note">{TEACHER_NOTES[activeLesson.id]?.[lang]?.[pageIndex] ?? (lang === 'fa' ? 'این نکته را با مثال‌های روزمره به مفهوم اصلی وصل کن و بعد به صفحهٔ بعد برو.' : 'Connect this idea to a real-world example before moving on.')}</p>
            </section>
            <div className="row">
              <button type="button" className="btn btn-ghost grow" disabled={pageIndex === 0} onClick={() => setPageIndex((v) => Math.max(0, v - 1))}>{lang === 'fa' ? 'صفحهٔ قبل' : 'Previous'}</button>
              {pageIndex < pageCount - 1 ? (
                <button type="button" className="btn btn-primary grow" onClick={() => setPageIndex((v) => Math.min(pageCount - 1, v + 1))}>{lang === 'fa' ? 'صفحهٔ بعد' : 'Next page'}</button>
              ) : (
                <button type="button" className="btn btn-primary grow" onClick={() => { setPhase('final'); setFinalAnswers({}); setFinalSubmitted(false); setFinalScore(null); }}>{lang === 'fa' ? 'شروع آزمون پایانی' : 'Start final exam'}</button>
              )}
            </div>
          </>
        )}

        {phase === 'final' && (
          <>
            <section className="card astro-intro">
              <span className="astro-kicker">{lang === 'fa' ? 'پایان آموزش' : 'END OF LESSON'}</span>
              <h2>{lang === 'fa' ? 'حالا دانسته‌هایت را امتحان کن' : 'Now test what you learned'}</h2>
              <p>{lang === 'fa' ? 'برای قبولی باید دست‌کم ۷۵٪ پاسخ‌ها درست باشد. اگر قبول نشوی، دوباره درس را مرور می‌کنی و آزمون را تکرار می‌کنی.' : 'You need at least 75% to pass. If you do not pass, review the lesson and try the exam again.'}</p>
            </section>
            <QuizPanel
              questions={questions}
              answers={finalAnswers}
              onAnswer={(q, a) => setFinalAnswers((current) => ({ ...current, [q]: a }))}
              submitted={finalSubmitted}
              onSubmit={completeFinal}
              title={lang === 'fa' ? 'آزمون پایانی' : 'Final exam'}
              buttonLabel={lang === 'fa' ? 'ثبت آزمون' : 'Submit exam'}
              lang={lang}
              score={finalScore ?? undefined}
              passing={(finalScore ?? 0) >= 75}
              resultLabel={finalScore === null ? undefined : (finalScore ?? 0) >= 75 ? (lang === 'fa' ? 'قبول شدی! درس بعدی باز شد.' : 'Passed! The next lesson is unlocked.') : (lang === 'fa' ? 'قبول نشدی؛ ابتدا درس را دوباره بخوان.' : 'Not passed. Review the lesson before retrying.')}
            />
            {finalSubmitted && finalScore !== null && (finalScore ?? 0) < 75 && <button type="button" className="btn btn-primary btn-block" onClick={() => { setPhase('reading'); setPageIndex(0); setFinalAnswers({}); setFinalSubmitted(false); setFinalScore(null); }}>{lang === 'fa' ? 'مرور دوبارهٔ درس' : 'Review lesson again'}</button>}
            {finalSubmitted && finalScore !== null && (finalScore ?? 0) >= 75 && <button type="button" className="btn btn-primary btn-block" onClick={backToCourse}>{lang === 'fa' ? 'بازگشت به مسیر یادگیری' : 'Back to learning path'}</button>}
          </>
        )}

        {phase === 'passed' && (
          <section className="card astro-success">
            <Icon name="trophy" size={34} color="var(--good)" />
            <h2>{lang === 'fa' ? 'عالی بود! این درس را گذراندی.' : 'Excellent! You passed this lesson.'}</h2>
            <p>{lang === 'fa' ? 'می‌توانی این درس را هر زمان خواستی مرور کنی. پیشرفتت حفظ می‌شود.' : 'You can review this lesson whenever you like. Your progress is saved.'}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={backToCourse}>{lang === 'fa' ? 'ادامهٔ مسیر' : 'Continue path'}</button>
          </section>
        )}

        {passed && phase === 'reading' && (
          <p className="tiny dim center">{lang === 'fa' ? 'حالت مرور؛ پیشرفت قبلی تو حفظ شده است.' : 'Review mode. Your previous progress is preserved.'}</p>
        )}
      </div>
    );
  }

  return (
    <div className="page astro-course">
      <PageHeader title={t('ast.title')} sub={t('ast.sub', { n: num(read.size, lang), total: num(LESSONS.length, lang) })} onBack={onBack} />
      <section className="card astro-path-intro">
        <h2>{lang === 'fa' ? 'مسیر یادگیری نجوم' : 'Astronomy learning path'}</h2>
        <p>{lang === 'fa' ? 'درس‌ها به‌ترتیب باز می‌شوند. برای رفتن به درس بعدی، باید آموزش را کامل کنی و در آزمون پایانی حداقل ۷۵٪ بگیری.' : 'Lessons unlock in order. Complete each lesson and score at least 75% on its final exam to continue.'}</p>
      </section>
      <div className="astro-path">
        {LESSONS.map((item, index) => {
          const itemText = lessonText(item, lang);
          const isUnlocked = unlocked(index);
          const isDone = read.has(item.id) && (app.data.planet.quizScores[item.id] ?? 0) >= 75;
          const best = app.data.planet.quizScores[item.id];
          return (
            <button key={item.id} type="button" className={['astro-lesson-row', isUnlocked ? '' : 'locked', isDone ? 'completed' : ''].filter(Boolean).join(' ')} disabled={!isUnlocked} onClick={() => openLesson(item.id)}>
              <span className="astro-lesson-number">{isDone ? <Icon name="check" size={17} /> : isUnlocked ? num(index + 1, lang) : <Icon name="lock" size={16} />}</span>
              <span className="grow astro-lesson-copy">
                <strong>{itemText.title}</strong>
                <span>{itemText.summary}</span>
                <small>{lang === 'fa' ? `${num(item.minutes, lang)} دقیقه مطالعه` : `${item.minutes} min read`}{best !== undefined ? ` · ${lang === 'fa' ? 'بهترین نمره' : 'Best score'}: ${num(best, lang)}٪` : ''}</small>
              </span>
              <span className="astro-lesson-status">{isDone ? (lang === 'fa' ? 'مرور' : 'Review') : isUnlocked ? (lang === 'fa' ? 'شروع' : 'Start') : (lang === 'fa' ? 'قفل' : 'Locked')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
