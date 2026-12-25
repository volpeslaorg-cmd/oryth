import { useEffect, useRef, useState } from 'react';
import Nebi3D from './Nebi3D';
import type { Page } from '../routes';
import type { AppData } from '../types';
import { buildInsights } from '../lib/ai';
import { summarizeDay } from '../lib/game';
import { todayKey } from '../lib/date';

interface Props { page: Page; data: AppData; onTalk: () => void; }
interface Visit { line: string; spot: string; motion: string; mood: 'calm' | 'curious' | 'excited' | 'shy' | 'sleepy'; }

type SavedMessage = { role?: string; content?: string };

function recentChatTopic(lang: 'fa' | 'en'): string | null {
  try {
    const raw = localStorage.getItem('oryth:chat:v1');
    const messages = raw ? JSON.parse(raw) as SavedMessage[] : [];
    const lastUser = [...messages].reverse().find((m) => m.role === 'user' && typeof m.content === 'string');
    const value = (lastUser?.content ?? '').trim().toLowerCase();
    if (!value || value.length < 5 || /^(راهنما|کمک|خلاصه.?امروز|ماموریت.?بعدی|وضعیت.?سیاره|انگیزه|guide|help|today-summary|next-mission|planet-status|motivation)$/.test(value)) return null;
    if (/درس|مطالعه|امتحان|ریاضی|study|math|exam/.test(value)) return lang === 'en' ? 'your studies and learning' : 'درس و یادگیری';
    if (/پروژه|کد|برنامه|oryth|project|code|app/.test(value)) return lang === 'en' ? 'your project' : 'پروژه‌ات';
    if (/فضا|ستاره|سیاه.?چاله|نجوم|space|star|black.?hole|astronomy/.test(value)) return lang === 'en' ? 'astronomy and space' : 'نجوم و فضا';
    if (/هدف|برنامه.?ریزی|آینده|goal|plan|future/.test(value)) return lang === 'en' ? 'your goals' : 'هدف‌هات';
    if (/خسته|ناراحت|استرس|نگران|حال.?بد|tired|sad|stress|anxious/.test(value)) return lang === 'en' ? 'something that was on your mind' : 'حسی که درباره‌اش حرف زدیم';
    return lang === 'en' ? 'the topic from our last conversation' : 'موضوع گفت‌وگوی قبلی‌مون';
  } catch {
    return null;
  }
}

function makeVisit(data: AppData): Visit {
  const lang = data.prefs.language;
  const today = todayKey();
  const day = summarizeDay(data.activities, today);
  const recent = [...data.activities]
    .filter((a) => a.completed)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
  const topic = recentChatTopic(lang);
  const insights = buildInsights(data, today);
  const insight = insights.find((item) => item.title && item.text);
  const choices: string[] = [];

  if (lang === 'en') {
    if (recent && recent.date === today) choices.push(`I noticed you completed “${recent.title}”. Want to tell me how it went?`);
    if (day.completed.length > 0) choices.push(`You completed ${day.completed.length} activities today. Which one mattered most to you?`);
    if (topic) choices.push(`Last time we talked about ${topic}. Has anything changed since then?`);
    if (insight) choices.push(`I noticed a pattern in your progress: ${insight.text} Want to look at it together?`);
    choices.push('I’m here if something is on your mind. Want to talk for a moment?');
  } else {
    if (recent && recent.date === today) choices.push(`دیدم «${recent.title}» رو انجام دادی؛ دوست داری بگی چطور پیش رفت؟`);
    if (day.completed.length > 0) choices.push(`امروز ${day.completed.length} فعالیت ثبت کردی؛ کدومش برات از همه مهم‌تر بود؟`);
    if (topic) choices.push(`دفعهٔ قبل دربارهٔ ${topic} حرف زدیم؛ از اون موقع چیزی تغییر کرده؟`);
    if (insight) choices.push(`یه الگو توی روندت دیدم: ${insight.text} دوست داری با هم بررسیش کنیم؟`);
    choices.push('اگه چیزی ذهنت رو مشغول کرده، من هستم؛ دوست داری چند دقیقه حرف بزنیم؟');
  }

  const line = choices[Math.floor(Math.random() * choices.length)];
  const spots = ['nebi-spot-top-left', 'nebi-spot-top-right', 'nebi-spot-side-left', 'nebi-spot-side-right'];
  const motions = ['nebi-motion-drop', 'nebi-motion-slide', 'nebi-motion-spin', 'nebi-motion-soft'];
  const moods: Visit['mood'][] = ['calm', 'curious', 'excited', 'shy', 'sleepy'];
  return {
    line,
    spot: spots[Math.floor(Math.random() * spots.length)],
    motion: motions[Math.floor(Math.random() * motions.length)],
    mood: moods[Math.floor(Math.random() * moods.length)],
  };
}

export default function NebiEncounter({ page, data, onTalk }: Props) {
  const [visit, setVisit] = useState<Visit | null>(null);
  const pageRef = useRef(page);
  const dataRef = useRef(data);
  pageRef.current = page;
  dataRef.current = data;

  useEffect(() => {
    let timer = 0;
    let hideTimer = 0;
    let alive = true;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (document.visibilityState === 'visible' && pageRef.current !== 'home' && !['settings', 'ai'].includes(pageRef.current)) {
          setVisit(makeVisit(dataRef.current));
          window.clearTimeout(hideTimer);
          hideTimer = window.setTimeout(() => setVisit(null), 10500);
        }
        schedule();
      }, 52000 + Math.random() * 52000);
    };
    schedule();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visit || page === 'home') return null;
  return (
    <aside className={`nebi-encounter ${visit.spot} ${visit.motion}`} aria-label={data.prefs.language === 'en' ? 'Nebi wants to talk' : 'نبی می‌خواهد با تو حرف بزند'}>
      <div className="nebi-encounter-model"><Nebi3D mood={visit.mood} /></div>
      <div className="nebi-encounter-copy">
        <p>{visit.line}</p>
        <button type="button" className="nebi-encounter-talk" onClick={onTalk}>
          {data.prefs.language === 'en' ? 'Talk with Nebi' : 'با نبی حرف بزن'}
        </button>
      </div>
      <button type="button" className="nebi-encounter-close" aria-label={data.prefs.language === 'en' ? 'Dismiss' : 'بستن'} onClick={() => setVisit(null)}>×</button>
    </aside>
  );
}
