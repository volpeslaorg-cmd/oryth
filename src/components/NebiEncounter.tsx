import { useEffect, useRef, useState } from 'react';
import Nebi3D from './Nebi3D';
import type { Page } from '../routes';

interface Props {
  language: 'fa' | 'en';
  completedCount: number;
  minutes: number;
  page: Page;
}
type Line = { id: string; fa: string; en: string };

const LINES: Line[] = [
  { id: 'welcome', fa: 'یه لحظه اومدم ببینم اوضاع سیاره چطوره! ✨', en: 'Just checking how our little world is doing! ✨' },
  { id: 'one', fa: 'همین یک قدم هم حساب می‌شه؛ لازم نیست هر روز رکورد بزنی.', en: 'One small step still counts. You do not need a record-breaking day.' },
  { id: 'learn', fa: 'امروز چیزی یاد گرفتی که دیروز نمی‌دونستی؟ همون رو نگه دار.', en: 'Did you learn something new today? Hold on to that.' },
  { id: 'rest', fa: 'بین تلاش‌هات یه نفس تازه هم بذار؛ من مراقب مدارم.', en: 'Leave room for a breath between efforts. I’ll keep the orbit steady.' },
  { id: 'focus', fa: 'اگه ذهنت شلوغه، فقط یک کار کوچیک رو انتخاب کن.', en: 'If your mind feels crowded, choose just one small task.' },
  { id: 'kind', fa: 'یه کار مهربونانه هم می‌تونه روز کسی رو عوض کنه.', en: 'A small act of kindness can change someone’s day.' },
  { id: 'water', fa: 'یه کم آب بخور و بعد برگرد؛ کاوشگرها هم استراحت می‌کنن.', en: 'Have some water, then come back. Explorers rest too.' },
  { id: 'plan', fa: 'برای ادامهٔ امروز، یه هدف کوتاه و شدنی انتخاب کنیم؟', en: 'Shall we pick one short, realistic goal for the rest of today?' },
  { id: 'curious', fa: 'من عاشق کشف چیزای تازه‌ام؛ امروز چی کنجکاوت کرد؟', en: 'I love discovering things. What made you curious today?' },
  { id: 'steady', fa: 'پیوستگی از سرعت مهم‌تره؛ آروم ولی واقعی جلو برو.', en: 'Consistency matters more than speed. Keep it real and steady.' },
  { id: 'space', fa: 'از این زاویه، سیاره‌مون یه ذره روشن‌تر به نظر میاد.', en: 'From this angle, our planet looks a little brighter.' },
  { id: 'review', fa: 'قبل از ادامه، یه نگاه کوتاه به کاری که انجام دادی بنداز.', en: 'Before moving on, take a moment to notice what you have done.' },
  { id: 'tomorrow', fa: 'لازم نیست همه‌چیز رو امروز تموم کنی؛ فردا هم بخشی از مسیره.', en: 'You do not have to finish everything today. Tomorrow is part of the journey.' },
  { id: 'mission', fa: 'یه مأموریت کوچیک انتخاب کنیم که واقعاً بهش می‌رسی؟', en: 'Want to choose a small mission you can genuinely complete?' },
  { id: 'creative', fa: 'یه ایده رو یادداشت کن؛ شاید بعداً تبدیل به چیز بزرگی بشه.', en: 'Write that idea down. It might become something bigger later.' },
  { id: 'movement', fa: 'اگه مدتیه نشستی، چند قدم راه رفتن بدنت رو تازه می‌کنه.', en: 'If you have been sitting for a while, a short walk can reset you.' },
  { id: 'patience', fa: 'رشد سیاره زمان می‌بره؛ رشد واقعی تو هم همین‌طوره.', en: 'A planet takes time to grow. So does meaningful progress.' },
  { id: 'checkin', fa: 'حالت چطوره؟ لازم نیست همیشه با حداکثر انرژی پیش بری.', en: 'How are you feeling? You do not need maximum energy every day.' },
  { id: 'question', fa: 'امروز یه سؤال جالب پیدا کن و دنبالش برو.', en: 'Find one interesting question today and follow it.' },
  { id: 'finish', fa: 'اگه کاری نیمه‌تموم مونده، فقط قدم بعدیش رو مشخص کن.', en: 'If something is unfinished, just define its next step.' },
  { id: 'spark', fa: 'یه جرقهٔ کوچیک کافیه تا مسیر تازه‌ای شروع بشه.', en: 'A tiny spark can be the beginning of a new path.' },
  { id: 'balance', fa: 'بین یادگیری، حرکت و استراحت تعادل بساز.', en: 'Make room for learning, movement, and rest.' },
  { id: 'notice', fa: 'به پیشرفت‌های کوچیکی که معمولاً نادیده می‌گیری توجه کن.', en: 'Notice the small improvements you usually overlook.' },
  { id: 'prepare', fa: 'یه چیز کوچیک برای فردا آماده کن تا شروعش راحت‌تر باشه.', en: 'Prepare one small thing for tomorrow to make starting easier.' },
  { id: 'activity1', fa: 'برای ثبت فعالیت، فقط چیزی رو بنویس که واقعاً انجام دادی؛ دقیق و بی‌اغراق.', en: 'When logging an activity, record what you actually did—clear and honest.' },
  { id: 'activity2', fa: 'مدت زمان مهمه، اما کیفیت و تمرکزت هم ارزش دارن.', en: 'Duration matters, but so do the quality and focus you brought.' },
  { id: 'activity3', fa: 'اگه فعالیتت چند بخش داشته، می‌تونی هر بخش رو جداگانه ثبت کنی.', en: 'If your activity had distinct parts, you can log them separately.' },
  { id: 'activity4', fa: 'یه یادداشت کوتاه دربارهٔ تجربه‌ات بنویس؛ بعداً به کارت میاد.', en: 'Add a short note about the experience. It may help you later.' },
  { id: 'activity5', fa: 'فعالیت‌های کوچیک و واقعی، تصویر دقیق‌تری از روزت می‌سازن.', en: 'Small, genuine actions create a more accurate picture of your day.' },
  { id: 'activity6', fa: 'قبل از ذخیره، دسته و زمان فعالیتت رو یه بار بررسی کن.', en: 'Before saving, double-check the activity category and time.' },
];

const ACTIVE_LINES: Line[] = [
  { id: 'today-a', fa: 'امروز {n} فعالیت کامل کردی؛ کدومش بیشتر بهت حس خوبی داد؟', en: 'You completed {n} activities today. Which one felt most rewarding?' },
  { id: 'today-b', fa: '{m} دقیقه برای خودت وقت گذاشتی؛ این زمان ارزشمنده.', en: 'You spent {m} minutes on yourself today. That time matters.' },
  { id: 'today-c', fa: 'تلاشت ثبت شده؛ برای ارزشمند بودن لازم نیست بیشترش کنی.', en: 'Your effort is recorded. You do not need to do more to make it count.' },
];
const EMPTY_LINES: Line[] = [
  { id: 'empty-a', fa: 'هنوز فعالیتی برای امروز ثبت نشده؛ اگه خواستی با یه قدم پنج‌دقیقه‌ای شروع کن.', en: 'Nothing logged today yet. If you like, start with a five-minute step.' },
  { id: 'empty-b', fa: 'امروز می‌تونه با یه کار کوچیک شروع بشه؛ انتخابش با توئه.', en: 'Today can begin with one small action. You choose which one.' },
];
const REST_LINES: Line[] = [
  { id: 'rest-a', fa: 'امروز زمان زیادی گذاشتی؛ استراحت هم بخشی از پیشرفته.', en: 'You have put in a lot of time today. Rest is part of progress too.' },
  { id: 'rest-b', fa: 'اگه خسته‌ای، ادامه دادن اجباری نیست؛ مراقب خودت باش.', en: 'If you are tired, you do not have to push on. Take care of yourself.' },
];

function chooseLine(count: number, minutes: number, page: Page, recent: string[]): Line {
  const contextual = minutes >= 150 ? REST_LINES : count > 0 ? ACTIVE_LINES : EMPTY_LINES;
  const activityLines = page === 'activities' ? LINES.filter((line) => line.id.startsWith('activity')) : [];
  const pool = [...contextual, ...activityLines, ...LINES].filter((line) => !recent.includes(line.id));
  const options = pool.length ? pool : LINES;
  return options[Math.floor(Math.random() * options.length)];
}

export default function NebiEncounter({ language, completedCount, minutes, page }: Props) {
  const [line, setLine] = useState<Line | null>(null);
  const values = useRef({ completedCount, minutes, page });
  values.current = { completedCount, minutes, page };

  useEffect(() => {
    let timer = 0;
    let hideTimer = 0;
    let alive = true;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (document.visibilityState === 'visible' && !['settings', 'ai'].includes(values.current.page)) {
          let recent: string[] = [];
          try {
            const saved: unknown = JSON.parse(localStorage.getItem('oryth:nebi:recent:v1') || '[]');
            if (Array.isArray(saved)) recent = saved.filter((value): value is string => typeof value === 'string');
          } catch { recent = []; }
          const chosen = chooseLine(values.current.completedCount, values.current.minutes, values.current.page, recent);
          recent = [chosen.id, ...recent].slice(0, 12);
          try { localStorage.setItem('oryth:nebi:recent:v1', JSON.stringify(recent)); } catch { /* local storage can be disabled */ }
          setLine(chosen);
          window.clearTimeout(hideTimer);
          hideTimer = window.setTimeout(() => setLine(null), 9200);
        }
        schedule();
      }, 42000 + Math.random() * 48000);
    };
    schedule();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!line) return null;
  const message = language === 'fa'
    ? line.fa.replace('{n}', String(completedCount)).replace('{m}', String(minutes))
    : line.en.replace('{n}', String(completedCount)).replace('{m}', String(minutes));

  return (
    <aside className="nebi-encounter" role="status" aria-live="polite">
      <div className="nebi-encounter-model"><Nebi3D /></div>
      <div className="nebi-encounter-copy">
        <strong>Nebi <span>✦</span></strong>
        <p>{message}</p>
      </div>
      <button type="button" className="nebi-encounter-close" aria-label={language === 'fa' ? 'بستن' : 'Close'} onClick={() => setLine(null)}>×</button>
    </aside>
  );
}
