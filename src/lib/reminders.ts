import { useEffect, useRef } from 'react';
import { useApp } from '../state';
import { translate, type TKey } from './i18n';
import { fmtMinutes, num, todayKey } from './date';
import { dailyMissions, langOf, summarizeDay } from './game';
import type { AppData } from '../types';

/* ============================================================
   یادآوری‌ها — فقط درون برنامه و بدون اعلان سیستمی
   یادآوری‌ها تا زمانی که ORYTH باز است بررسی می‌شوند.
   ============================================================ */

const SENT_KEY = 'oryth:reminders:v1';

function loadSent(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SENT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveSent(sent: Record<string, string>): void {
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {
    // ignore
  }
}

interface Reminder {
  key: string;
  titleKey: TKey;
  bodyKey: TKey;
  vars?: Record<string, string | number>;
}

function dueReminders(data: AppData, today: string): Reminder[] {
  const out: Reminder[] = [];
  const prefs = data.prefs.notifications;
  const lang = langOf(data);
  const day = summarizeDay(data.activities, today);
  const hour = new Date().getHours();

  if (prefs.missionReminders && hour >= 9) {
    const ready = dailyMissions(data, today).filter((m) => m.done && !m.claimed).length;
    if (ready > 0) {
      out.push({
        key: `mission|${today}`,
        titleKey: 'notify.missionTitle',
        bodyKey: 'notify.missionBody',
        vars: { n: num(ready, lang) },
      });
    }
  }
  if (prefs.dailySummary && hour >= 18 && day.completed.length > 0) {
    out.push({
      key: `summary|${today}`,
      titleKey: 'notify.summaryTitle',
      bodyKey: 'notify.summaryBody',
      vars: { n: num(day.completed.length, lang), time: fmtMinutes(day.minutes, lang), xp: num(day.xp, lang) },
    });
  }
  if (prefs.activityReminders && hour >= 10 && day.completed.length === 0) {
    out.push({ key: `activity|${today}`, titleKey: 'notify.activityTitle', bodyKey: 'notify.activityBody' });
  }
  if (prefs.events) {
    for (const e of data.events.filter((ev) => ev.date === today)) {
      out.push({
        key: `event|${today}|${e.id}`,
        titleKey: 'notify.eventTitle',
        bodyKey: 'notify.eventBody',
        vars: { title: e.title },
      });
    }
  }
  return out;
}

/** بررسی یادآوری‌های سررسیدشده؛ هر کدام حداکثر یک بار در روز */
export function useReminders(): void {
  const app = useApp();
  const appRef = useRef(app);
  appRef.current = app;

  useEffect(() => {
    const check = () => {
      const current = appRef.current;
      if (!current || !current.data.prefs?.notifications) return;
      const today = todayKey();
      const sent = loadSent();
      let dirty = false;
      for (const k of Object.keys(sent)) {
        if (!k.includes(`|${today}`)) {
          delete sent[k];
          dirty = true;
        }
      }
      const lang = langOf(current.data);
      for (const r of dueReminders(current.data, today)) {
        if (sent[r.key]) continue;
        sent[r.key] = new Date().toISOString();
        dirty = true;
        const title = translate(lang, r.titleKey, r.vars);
        const body = translate(lang, r.bodyKey, r.vars);
        current.notify(`${title} — ${body}`);
      }
      if (dirty) saveSent(sent);
    };
    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, []);
}

