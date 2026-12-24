import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Activity, AppData, CategoryId, Importance, LogKind, PlanetLog } from './types';
import { loadData, saveData } from './lib/storage';
import { applyRewards, calcRewards, emptyData, levelInfo, stageOf } from './lib/planet';
import { faNum, todayKey } from './lib/date';
import { makeSampleData } from './lib/sample';

export interface ActivityInput {
  title: string;
  note?: string;
  category: CategoryId;
  date: string;
  startTime?: string;
  endTime?: string;
  minutes: number;
  importance: Importance;
}

interface AppContextValue {
  data: AppData;
  activities: Activity[];
  toast: string | null;
  addActivity(input: ActivityInput): Activity | null;
  removeActivity(id: string): void;
  claimMission(key: string, title: string, reward: number): void;
  completeLesson(lessonId: string, title: string): void;
  loadSample(): void;
  clearSample(): void;
  resetAll(): void;
  replaceAll(data: AppData): void;
  notify(text: string): void;
}

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${raw}`;
}

function makeLog(kind: LogKind, text: string, xp?: number, date = todayKey()): PlanetLog {
  return { id: uid('l'), date, kind, text, xp };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveData(data);
  }, [data]);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const addActivity = useCallback((input: ActivityInput) => {
    const minutes = Math.max(1, Math.min(24 * 60, Math.round(input.minutes)));
    const rewards = calcRewards(minutes, input.importance);
    const now = new Date().toISOString();
    const activity: Activity = {
      id: uid('a'),
      title: input.title.trim().slice(0, 80),
      note: input.note?.trim().slice(0, 300) || undefined,
      category: input.category,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      minutes,
      importance: input.importance,
      ...rewards,
      createdAt: now,
    };

    setData((prev) => {
      const beforeLevel = levelInfo(prev.planet.totalXp).level;
      const beforeStage = stageOf(prev.planet.totalXp).stage.index;
      const afterXp = prev.planet.totalXp + rewards.xp;
      const afterLevel = levelInfo(afterXp).level;
      const afterStage = stageOf(afterXp).stage.index;

      const logs: PlanetLog[] = [makeLog('note', `فعالیت «${activity.title}» ثبت شد`, rewards.xp, activity.date)];
      if (afterLevel > beforeLevel) {
        logs.push(makeLog('level', `سیاره به سطح ${faNum(afterLevel)} رسید`));
      }
      if (afterStage > beforeStage) {
        const s = stageOf(afterXp).stage;
        logs.push(makeLog('stage', `مرحلهٔ تکامل: ${s.name} — ${s.title}`));
      }

      return {
        ...prev,
        activities: [...prev.activities, activity],
        planet: {
          ...applyRewards(prev.planet, rewards.xp, rewards.crystals, rewards.stardust),
          log: [...prev.planet.log, ...logs].slice(-80),
        },
      };
    });

    return activity;
  }, []);

  const removeActivity = useCallback((id: string) => {
    setData((prev) => {
      const target = prev.activities.find((a) => a.id === id);
      if (!target) return prev;
      return {
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
        planet: applyRewards(prev.planet, -target.xp, -target.crystals, -target.stardust),
      };
    });
  }, []);

  const claimMission = useCallback((key: string, title: string, reward: number) => {
    setData((prev) => {
      if (prev.planet.missionsDone.includes(key)) return prev;
      const beforeLevel = levelInfo(prev.planet.totalXp).level;
      const beforeStage = stageOf(prev.planet.totalXp).stage.index;
      const afterXp = prev.planet.totalXp + reward;
      const afterLevel = levelInfo(afterXp).level;
      const afterStage = stageOf(afterXp).stage.index;
      const logs: PlanetLog[] = [makeLog('mission', `مأموریت «${title}» کامل شد`, reward)];
      if (afterStage > beforeStage) {
        const s = stageOf(afterXp).stage;
        logs.push(makeLog('stage', `مرحلهٔ تکامل: ${s.name} — ${s.title}`));
      } else if (afterLevel > beforeLevel) {
        logs.push(makeLog('level', `سیاره به سطح ${faNum(afterLevel)} رسید`));
      }
      return {
        ...prev,
        planet: {
          ...applyRewards(prev.planet, reward, 3, 2),
          missionsDone: [...prev.planet.missionsDone, key],
          log: [...prev.planet.log, ...logs].slice(-80),
        },
      };
    });
  }, []);

  const completeLesson = useCallback((lessonId: string, title: string) => {
    setData((prev) => {
      if (prev.planet.lessonsRead.includes(lessonId)) return prev;
      const reward = 15;
      const beforeLevel = levelInfo(prev.planet.totalXp).level;
      const beforeStage = stageOf(prev.planet.totalXp).stage.index;
      const afterXp = prev.planet.totalXp + reward;
      const afterLevel = levelInfo(afterXp).level;
      const afterStage = stageOf(afterXp).stage.index;
      const logs: PlanetLog[] = [makeLog('lesson', `درس «${title}» خوانده شد`, reward)];
      if (afterStage > beforeStage) {
        const s = stageOf(afterXp).stage;
        logs.push(makeLog('stage', `مرحلهٔ تکامل: ${s.name} — ${s.title}`));
      } else if (afterLevel > beforeLevel) {
        logs.push(makeLog('level', `سیاره به سطح ${faNum(afterLevel)} رسید`));
      }
      return {
        ...prev,
        planet: {
          ...applyRewards(prev.planet, reward, 1, 0),
          lessonsRead: [...prev.planet.lessonsRead, lessonId],
          log: [...prev.planet.log, ...logs].slice(-80),
        },
      };
    });
  }, []);

  const loadSample = useCallback(() => {
    setData(makeSampleData());
  }, []);

  const clearSample = useCallback(() => {
    setData(emptyData());
  }, []);

  const resetAll = useCallback(() => {
    setData(emptyData());
  }, []);

  const replaceAll = useCallback((incoming: AppData) => {
    setData({ ...incoming, version: 1 });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      activities: data.activities,
      toast,
      addActivity,
      removeActivity,
      claimMission,
      completeLesson,
      loadSample,
      clearSample,
      resetAll,
      replaceAll,
      notify,
    }),
    [
      data,
      toast,
      addActivity,
      removeActivity,
      claimMission,
      completeLesson,
      loadSample,
      clearSample,
      resetAll,
      replaceAll,
      notify,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" role="status" key={toast}>
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
