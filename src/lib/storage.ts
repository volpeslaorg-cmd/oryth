import type { Activity, AppData, CategoryId, Importance, PlanetLog, PlanetState } from '../types';
import { CATEGORIES, emptyData, emptyPlanet } from './planet';
import { isValidDateKey } from './date';

const STORAGE_KEY = 'oryth:data:v1';

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const parsed = sanitizeData(JSON.parse(raw));
    return parsed ?? emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // حافظه پر است یا دسترسی نیست؛ اپ بدون ذخیره هم کار می‌کند
  }
}

const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));

function sanitizeActivity(raw: unknown): Activity | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title.trim().slice(0, 80) : '';
  if (!title) return null;
  const category = CATEGORY_IDS.has(String(r.category)) ? (r.category as CategoryId) : 'mind';
  const date = typeof r.date === 'string' && isValidDateKey(r.date) ? r.date : null;
  if (!date) return null;
  const minutes = Math.max(1, Math.min(24 * 60, Math.round(Number(r.minutes) || 1)));
  const imp = Math.round(Number(r.importance));
  const importance = (imp >= 1 && imp <= 5 ? imp : 3) as Importance;
  const xp = Math.max(0, Math.round(Number(r.xp) || 0));
  const crystals = Math.max(0, Math.round(Number(r.crystals) || 0));
  const stardust = Math.max(0, Math.round(Number(r.stardust) || 0));
  const clean = (t: unknown) => (typeof t === 'string' && /^\d{2}:\d{2}$/.test(t) ? t : undefined);
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    note: typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 300) : undefined,
    category,
    date,
    startTime: clean(r.startTime),
    endTime: clean(r.endTime),
    minutes,
    importance,
    xp,
    crystals,
    stardust,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
  };
}

function sanitizePlanet(raw: unknown): PlanetState {
  if (!raw || typeof raw !== 'object') return emptyPlanet();
  const r = raw as Record<string, unknown>;
  const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const logs: PlanetLog[] = Array.isArray(r.log)
    ? r.log
        .filter((l): l is Record<string, unknown> => !!l && typeof l === 'object')
        .map((l) => ({
          id: typeof l.id === 'string' ? l.id : `l-${Math.random().toString(36).slice(2, 8)}`,
          date: typeof l.date === 'string' && isValidDateKey(l.date) ? l.date : new Date().toISOString().slice(0, 10),
          kind: (['level', 'stage', 'mission', 'lesson', 'note'] as const).includes(l.kind as never)
            ? (l.kind as PlanetLog['kind'])
            : 'note',
          text: typeof l.text === 'string' ? l.text.slice(0, 160) : '',
          xp: typeof l.xp === 'number' ? l.xp : undefined,
        }))
        .filter((l) => l.text)
        .slice(-80)
    : [];
  return {
    totalXp: Math.max(0, Math.round(Number(r.totalXp) || 0)),
    crystals: Math.max(0, Math.round(Number(r.crystals) || 0)),
    stardust: Math.max(0, Math.round(Number(r.stardust) || 0)),
    missionsDone: strList(r.missionsDone),
    lessonsRead: strList(r.lessonsRead),
    log: logs,
  };
}

export function sanitizeData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.activities) || !r.planet || typeof r.planet !== 'object') return null;
  const activities = r.activities.map(sanitizeActivity).filter((a): a is Activity => a !== null);
  return {
    version: 1,
    activities,
    planet: sanitizePlanet(r.planet),
    sampleActive: r.sampleActive === true,
  };
}

export function exportBackup(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `oryth-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
