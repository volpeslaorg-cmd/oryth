import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  Activity,
  AiSettings,
  AppData,
  BuildCategoryId,
  BuildItemId,
  PlanetSeed,
  BranchId,
  Category,
  Importance,
  InnerNote,
  MemoryKind,
  PersonalEvent,
  PersonalMission,
  PlanetLog,
  PlanetState,
  Prefs,
  Resources,
  Story,
  TimeMode,
} from './types';
import { loadData, saveData, emptyData, emptyPlanet } from './lib/storage';
import { isPerformanceDiagnosticsEnabled, recordStorageSave } from './lib/performanceDiagnostics';
import {
  BRANCHES,
  CATEGORIES,
  branchLevelName,
  branchName,
  categoryOf,
  checkUpgrade,
  dailyMissions,
  langOf,
  levelInfo,
  makeCustomCategory,
  missionReward,
  personalMissions,
  planetaryMissions,
  stageOf,
} from './lib/game';
import { addResources, hasResources, scoreActivity, subResources, ZERO_RESOURCES } from './lib/scoring';
import { isValidDateKey, todayKey } from './lib/date';
import { validateActivityTime } from './lib/activity-time';
import { makeSampleData } from './lib/sample';
import { LESSONS } from './lib/lessons';
import { buildItem } from './lib/builds';
import { isLandPosition } from './lib/planetLand';
import { findActiveSynergies, SYNERGY_RULES } from './lib/synergies';
import { advanceSettlers, createEligibleSettlers, getStarTreeFruitCount, shouldBuildStarTree } from './lib/settlers';

export interface ActivityInput {
  title: string;
  note?: string;
  category: string;
  date: string;
  startTime?: string;
  endTime?: string;
  minutes: number;
  timeMode: TimeMode;
  completed: boolean;
  importance: Importance;
  aiAssisted?: boolean;
}

interface AppContextValue {
  data: AppData;
  categories: Category[];
  toast: string | null;
  notify(text: string): void;
  addActivity(input: ActivityInput): Activity;
  updateActivity(id: string, input: ActivityInput): void;
  deleteActivity(id: string): void;
  claimMission(key: string): void;
  upgradeBranch(branch: BranchId): void;
  purchaseBuild(itemId: BuildItemId): void;
  placeBuild(category: BuildCategoryId, itemId: BuildItemId, position: PlanetSeed): void;
  moveBuild(regionId: string, position: PlanetSeed): void;
  removeBuild(regionId: string): void;
  addPersonalMission(input: { title: string; description?: string; metric: 'count' | 'minutes'; category: string | 'any'; target: number; deadline?: string }): void;
  deletePersonalMission(id: string): void;
  addEvent(input: { date: string; title: string; note?: string }): void;
  deleteEvent(id: string): void;
  addInnerNote(input: { title: string; body: string; mood?: string; date: string }): void;
  deleteInnerNote(id: string): void;
  saveStory(input: { id?: string; title: string; body: string; date: string; tags?: string[] }): void;
  deleteStory(id: string): void;
  addMemory(text: string, kind: MemoryKind): void;
  updateMemory(id: string, text: string, kind: MemoryKind): void;
  deleteMemory(id: string): void;
  clearMemories(): void;
  completeLesson(lessonId: string, title: string): void;
  saveQuizScore(lessonId: string, score: number): void;
  setAi(settings: AiSettings): void;
  setPrefs(patch: Omit<Partial<Prefs>, 'notifications'> & { notifications?: Partial<Prefs['notifications']> }): void;
  addCustomCategory(name: string): string | null;
  removeCustomCategory(id: string): void;
  loadSample(): void;
  resetAll(): void;
  replaceAll(data: AppData): void;
}

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${raw}`;
}

function makeLog(kind: PlanetLog['kind'], text: string, xp?: number, resources?: Partial<Resources>, date = todayKey()): PlanetLog {
  return { id: uid('l'), date, kind, text, xp, resources };
}

function logLevels(prev: PlanetState, next: PlanetState, logs: PlanetLog[]) {
  const beforeLevel = levelInfo(prev.totalXp).level;
  const afterLevel = levelInfo(next.totalXp).level;
  if (afterLevel > beforeLevel) logs.push(makeLog('level', `level ${afterLevel}`));
}

function syncLivingPlanet(
  planet: PlanetState,
  builds: PlanetState['builds'],
  activities: Activity[],
  lessonsRead: string[],
  now: string,
  allowNewDiscoveries = false,
): PlanetState {
  const active = allowNewDiscoveries ? findActiveSynergies(builds) : [];
  const known = new Set((planet.discoveries ?? []).map((entry) => entry.synergyId));
  const newlyDiscovered = active
    .filter((entry) => !known.has(entry.id))
    .map((entry) => ({
      synergyId: entry.id,
      buildIds: [entry.first.id, entry.second.id] as [string, string],
      discoveredAt: now,
    }));
  let discoveries = [...(planet.discoveries ?? []), ...newlyDiscovered].slice(-100);
  const initialSettlers = createEligibleSettlers(builds, planet.settlers, now);
  const settlers = advanceSettlers(initialSettlers, activities, lessonsRead, now);
  let starTree = planet.starTree;
  if (shouldBuildStarTree(settlers)) {
    starTree = starTree
      ? { ...starTree, fruitCount: getStarTreeFruitCount(lessonsRead) }
      : { builtAt: now, celebratedAt: now, fruitCount: getStarTreeFruitCount(lessonsRead) };
  }
  const discoveryLogs = newlyDiscovered.map((entry) => {
    const rule = SYNERGY_RULES.find((candidate) => candidate.id === entry.synergyId);
    return makeLog('story', `کشف تازه: ${rule?.titleFa ?? entry.synergyId}`);
  });
  return {
    ...planet,
    discoveries,
    settlers,
    ...(starTree ? { starTree } : {}),
    log: discoveryLogs.length ? [...planet.log, ...discoveryLogs].slice(-120) : planet.log,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());

  // loadData is synchronous and completes before the first React render.
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('oryth:data-ready'));
  }, []);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const saveWarned = useRef(false);
  const lastSavedData = useRef(data);

  // Coalesce rapid state changes and write after the optimistic UI commit.
  // If local persistence fails, restore the last successfully saved snapshot.
  useEffect(() => {
    const persist = () => {
      const diagnosticsEnabled = isPerformanceDiagnosticsEnabled();
      const saveStartedAt = diagnosticsEnabled ? performance.now() : 0;
      const ok = saveData(data);
      if (diagnosticsEnabled) recordStorageSave(performance.now() - saveStartedAt);
      if (ok) {
        lastSavedData.current = data;
        saveWarned.current = false;
        return;
      }
      setData((current) => current === data ? lastSavedData.current : current);
      if (!saveWarned.current) {
        saveWarned.current = true;
        setToast('Storage is full or blocked; the last change was reverted.');
      }
    };
    const timeout = window.setTimeout(persist, 0);
    const flush = () => {
      if (saveData(data)) lastSavedData.current = data;
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('pagehide', flush);
    };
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

  const discoveryToastKey = useRef<string | null>(null);
  const discoveryToastInitialized = useRef(false);
  useEffect(() => {
    const latest = data.planet.discoveries?.[data.planet.discoveries.length - 1];
    const key = latest ? `${latest.synergyId}:${latest.discoveredAt}` : null;
    if (!discoveryToastInitialized.current) {
      discoveryToastInitialized.current = true;
      discoveryToastKey.current = key;
      return;
    }
    if (key && key !== discoveryToastKey.current) {
      discoveryToastKey.current = key;
      notify(data.prefs.language === 'fa'
        ? 'کشف تازه‌ای به دفتر کشف‌ها اضافه شد.'
        : 'A new discovery was added to the Discovery Journal.');
    }
  }, [data.planet.discoveries, data.prefs.language, notify]);

  const buildActivity = useCallback(
    (prev: AppData, id: string, input: ActivityInput, createdAt: string): Activity => {
      const cat = categoryOf(prev, input.category);
      const minutes = input.timeMode === 'none' ? 0 : Math.max(0, Math.min(24 * 60, Math.round(input.minutes)));
      const rewards = scoreActivity({
        minutes,
        importance: input.importance,
        completed: input.completed,
        weights: cat.weights,
      });
      return {
        id,
        title: input.title.trim().slice(0, 80) || 'Activity',
        note: input.note?.trim().slice(0, 400) || undefined,
        category: cat.id,
        date: input.date,
        startTime: input.timeMode === 'manual' ? input.startTime : input.timeMode === 'timer' ? input.startTime : undefined,
        endTime: input.timeMode === 'manual' ? input.endTime : input.timeMode === 'timer' ? input.endTime : undefined,
        minutes,
        timeMode: input.timeMode,
        completed: input.completed,
        importance: input.importance,
        ...rewards,
        aiAssisted: input.aiAssisted === true,
        createdAt,
        updatedAt: new Date().toISOString(),
      };
    },
    [],
  );

  const addActivity = useCallback((input: ActivityInput): Activity => {
    const id = uid('a');
    if (!isValidDateKey(input.date) || input.date > todayKey()) {
      return {
        id,
        title: input.title,
        category: input.category,
        date: input.date,
        minutes: input.minutes,
        timeMode: input.timeMode,
        completed: input.completed,
        importance: input.importance,
        xp: 0,
        resources: { ...ZERO_RESOURCES },
        createdAt: new Date().toISOString(),
      };
    }
    let created: Activity | null = null;
    setData((prev) => {
      if (prev.activities.some((activity) => activity.id === id)) return prev;
      const validation = validateActivityTime(prev.activities, input);
      if (validation.futureTime || validation.zeroManualDuration || validation.overLimitDate) return prev;
      const activity = buildActivity(prev, id, input, new Date().toISOString());
      created = activity;
      const logs: PlanetLog[] = [];
      const resources = addResources(prev.planet.resources, activity.resources);
      const earned = addResources(prev.planet.earned, activity.resources);
      const nextPlanet: PlanetState = {
        ...prev.planet,
        totalXp: prev.planet.totalXp + activity.xp,
        resources,
        earned,
      };
      logs.push(makeLog('note', activity.title, activity.xp, activity.resources, activity.date));
      logLevels(prev.planet, nextPlanet, logs);
      return {
        ...prev,
        activities: [...prev.activities, activity],
        planet: syncLivingPlanet(
          { ...nextPlanet, log: [...prev.planet.log, ...logs].slice(-120) },
          nextPlanet.builds,
          [...prev.activities, activity],
          nextPlanet.lessonsRead,
          activity.createdAt,
        ),
      };
    });
    return (
      created ?? {
        id,
        title: input.title,
        category: input.category,
        date: input.date,
        minutes: input.minutes,
        timeMode: input.timeMode,
        completed: input.completed,
        importance: input.importance,
        xp: 0,
        resources: { ...ZERO_RESOURCES },
        createdAt: new Date().toISOString(),
      }
    );
  }, [buildActivity]);

  const updateActivity = useCallback((id: string, input: ActivityInput) => {
    if (!isValidDateKey(input.date) || input.date > todayKey()) return;
    setData((prev) => {
      const old = prev.activities.find((a) => a.id === id);
      if (!old) return prev;
      const validation = validateActivityTime(prev.activities, input, id);
      if (validation.futureTime || validation.zeroManualDuration || validation.overLimitDate) return prev;
      const updated = buildActivity(prev, id, input, old.createdAt);
      const basePlanet: PlanetState = {
        ...prev.planet,
        totalXp: Math.max(0, prev.planet.totalXp - old.xp),
        resources: subResources(prev.planet.resources, old.resources),
        earned: subResources(prev.planet.earned, old.resources),
      };
      const nextPlanet: PlanetState = {
        ...basePlanet,
        totalXp: basePlanet.totalXp + updated.xp,
        resources: addResources(basePlanet.resources, updated.resources),
        earned: addResources(basePlanet.earned, updated.resources),
      };
      const logs: PlanetLog[] = [makeLog('note', updated.title, undefined, undefined, updated.date)];
      logLevels(prev.planet, nextPlanet, logs);
      return {
        ...prev,
        activities: prev.activities.map((a) => (a.id === id ? updated : a)),
        planet: { ...nextPlanet, log: [...prev.planet.log, ...logs].slice(-120) },
      };
    });
  }, [buildActivity]);

  const deleteActivity = useCallback((id: string) => {
    setData((prev) => {
      const target = prev.activities.find((a) => a.id === id);
      if (!target) return prev;
      return {
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
        planet: {
          ...prev.planet,
          totalXp: Math.max(0, prev.planet.totalXp - target.xp),
          resources: subResources(prev.planet.resources, target.resources),
          earned: subResources(prev.planet.earned, target.resources),
          log: [...prev.planet.log, makeLog('note', target.title, undefined, undefined, target.date)].slice(-120),
        },
      };
    });
  }, []);

  const claimMission = useCallback((key: string) => {
    setData((prev) => {
      if (prev.planet.missionsDone.includes(key)) return prev;
      const daily = dailyMissions(prev, key.split('|')[0]);
      const personal = personalMissions(prev);
      const planetary = planetaryMissions(prev.planet, langOf(prev));
      const mission = [...daily, ...personal, ...planetary].find((m) => m.key === key);
      if (!mission || !mission.done || mission.claimed) return prev;
      const reward = missionReward(key, prev);
      const gained: Resources = {
        knowledge: reward.resources.knowledge ?? 0,
        life: reward.resources.life ?? 0,
        energy: reward.resources.energy ?? 0,
        matter: reward.resources.matter ?? 0,
      };
      const nextPlanet: PlanetState = {
        ...prev.planet,
        totalXp: prev.planet.totalXp + reward.xp,
        resources: addResources(prev.planet.resources, gained),
        earned: addResources(prev.planet.earned, gained),
      };
      const logs: PlanetLog[] = [makeLog('mission', mission.title, reward.xp, reward.resources)];
      logLevels(prev.planet, nextPlanet, logs);
      return {
        ...prev,
        personalMissions: key.startsWith('personal|')
          ? prev.personalMissions.map((m) => (`personal|${m.id}` === key ? { ...m, claimed: true } : m))
          : prev.personalMissions,
        planet: {
          ...nextPlanet,
          missionsDone: [...prev.planet.missionsDone, key],
          log: [...prev.planet.log, ...logs].slice(-120),
        },
      };
    });
  }, []);

  const upgradeBranch = useCallback((branch: BranchId) => {
    setData((prev) => {
      const stage = stageOf(prev.planet).stage.index;
      const check = checkUpgrade(prev.planet, branch, stage, langOf(prev));
      if (!check.ok) return prev;
      const nextLevel = check.nextLevel;
      const nextPlanet: PlanetState = {
        ...prev.planet,
        resources: subResources(prev.planet.resources, check.cost),
        dev: { ...prev.planet.dev, [branch]: nextLevel },
      };
      const logs: PlanetLog[] = [
        makeLog(
          'build',
          `${branchName(branch, langOf(prev))}: ${branchLevelName(branch, nextLevel - 1, langOf(prev))}`,
          undefined,
          check.cost,
        ),
      ];
      logLevels(prev.planet, nextPlanet, logs);
      return {
        ...prev,
        planet: { ...nextPlanet, log: [...prev.planet.log, ...logs].slice(-120) },
      };
    });
  }, []);

  const purchaseBuild = useCallback((itemId: BuildItemId) => {
    const item = buildItem(itemId);
    if (!item) return;
    setData((prev) => {
      if (!hasResources(prev.planet.resources, item.cost)) return prev;
      const purchasedBuilds = {
        ...prev.planet.purchasedBuilds,
        [itemId]: Math.min(999, (prev.planet.purchasedBuilds[itemId] ?? 0) + 1),
      };
      const nextPlanet: PlanetState = {
        ...prev.planet,
        resources: subResources(prev.planet.resources, item.cost),
        purchasedBuilds,
        log: [...prev.planet.log, makeLog('build', `Purchased: ${item.name}`, undefined, item.cost)].slice(-120),
      };
      return { ...prev, planet: nextPlanet };
    });
  }, []);

  const placeBuild = useCallback((category: BuildCategoryId, itemId: BuildItemId, position: PlanetSeed) => {
    const item = buildItem(itemId);
    if (!item || item.category !== category) return;
    const length = Math.hypot(position[0], position[1], position[2]);
    if (length < 0.001 || !isLandPosition(position)) return;
    const normalized: PlanetSeed = [position[0] / length, position[1] / length, position[2] / length];
    const now = new Date().toISOString();
    setData((prev) => {
      const owned = prev.planet.purchasedBuilds[itemId] ?? 0;
      if (owned < 1) return prev;
      const existing = prev.planet.builds.find((region) => {
        if (region.category !== category || region.itemId !== itemId) return false;
        const dot = region.position[0] * normalized[0] + region.position[1] * normalized[1] + region.position[2] * normalized[2];
        return dot >= Math.cos(0.14);
      });
      const baseRadius = itemId === 'grove' ? 0.12 : itemId === 'wetland' ? 0.105 : itemId === 'orchard' ? 0.095 : 0.06;
      const builds = existing
        ? prev.planet.builds.map((region) => region.id === existing.id
            ? { ...region, units: Math.min(100, region.units + 1), radius: Math.min(0.24, baseRadius + Math.min(99, region.units) * 0.0045), updatedAt: now }
            : region)
        : [...prev.planet.builds, {
            id: uid('region'), category, itemId, position: normalized, units: 1,
            radius: baseRadius, createdAt: now, updatedAt: now,
          }];
      const remaining = owned - 1;
      const purchasedBuilds = { ...prev.planet.purchasedBuilds };
      if (remaining > 0) purchasedBuilds[itemId] = remaining;
      else delete purchasedBuilds[itemId];
      const nextPlanet: PlanetState = {
        ...prev.planet,
        purchasedBuilds,
        builds,
        log: [...prev.planet.log, makeLog('build', item.name)].slice(-120),
      };
      return { ...prev, planet: syncLivingPlanet(nextPlanet, builds, prev.activities, prev.planet.lessonsRead, now, true) };
    });
  }, []);

  const moveBuild = useCallback((regionId: string, position: PlanetSeed) => {
    const length = Math.hypot(position[0], position[1], position[2]);
    if (length < 0.001 || !isLandPosition(position)) return;
    const normalized: PlanetSeed = [position[0] / length, position[1] / length, position[2] / length];
    const now = new Date().toISOString();
    setData((prev) => {
      const target = prev.planet.builds.find((region) => region.id === regionId);
      if (!target) return prev;
      const item = buildItem(target.itemId);
      const builds = prev.planet.builds.map((region) => region.id === regionId
        ? { ...region, position: normalized, updatedAt: now }
        : region);
      const movedPlanet = {
        ...prev.planet,
        builds,
        log: [...prev.planet.log, makeLog('build', `Moved: ${item?.name ?? target.itemId}`)].slice(-120),
      };
      return { ...prev, planet: syncLivingPlanet(movedPlanet, builds, prev.activities, prev.planet.lessonsRead, now, true) };
    });
  }, []);

  const removeBuild = useCallback((regionId: string) => {
    setData((prev) => {
      const target = prev.planet.builds.find((region) => region.id === regionId);
      if (!target) return prev;
      const item = buildItem(target.itemId);
      const purchasedBuilds = {
        ...prev.planet.purchasedBuilds,
        [target.itemId]: (prev.planet.purchasedBuilds[target.itemId] ?? 0) + target.units,
      };
      const builds = prev.planet.builds.filter((region) => region.id !== regionId);
      const removedPlanet = {
        ...prev.planet,
        builds,
        purchasedBuilds,
        log: [...prev.planet.log, makeLog('build', `Removed: ${item?.name ?? target.itemId}`)].slice(-120),
      };
      return { ...prev, planet: syncLivingPlanet(removedPlanet, builds, prev.activities, prev.planet.lessonsRead, new Date().toISOString()) };
    });
  }, []);

  const addPersonalMission = useCallback<AppContextValue['addPersonalMission']>((input) => {
    setData((prev) => ({
      ...prev,
      personalMissions: [
        ...prev.personalMissions,
        {
          id: uid('pm'),
          title: input.title.trim().slice(0, 80) || 'Goal',
          description: input.description?.trim().slice(0, 240) || undefined,
          metric: input.metric,
          category: input.category,
          target: Math.max(1, Math.min(10000, Math.round(input.target))),
          deadline: input.deadline,
          createdAt: new Date().toISOString(),
          claimed: false,
        },
      ],
    }));
  }, []);

  const deletePersonalMission = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      personalMissions: prev.personalMissions.filter((m) => m.id !== id),
    }));
  }, []);

  const addEvent = useCallback<AppContextValue['addEvent']>((input) => {
    setData((prev) => ({
      ...prev,
      events: [...prev.events, { id: uid('e'), date: input.date, title: input.title.trim().slice(0, 80), note: input.note?.trim().slice(0, 240) || undefined }],
    }));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setData((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
  }, []);

  const addInnerNote = useCallback<AppContextValue['addInnerNote']>((input) => {
    setData((prev) => ({
      ...prev,
      innerNotes: [
        { id: uid('n'), title: input.title.trim().slice(0, 80) || 'Untitled', body: input.body.trim().slice(0, 4000), mood: input.mood?.slice(0, 20) || undefined, date: input.date, createdAt: new Date().toISOString() },
        ...prev.innerNotes,
      ],
    }));
  }, []);

  const deleteInnerNote = useCallback((id: string) => {
    setData((prev) => ({ ...prev, innerNotes: prev.innerNotes.filter((n) => n.id !== id) }));
  }, []);

  const saveStory = useCallback<AppContextValue['saveStory']>((input) => {
    setData((prev) => {
      const now = new Date().toISOString();
      const tags = (input.tags ?? [])
        .map((t) => t.trim().slice(0, 24))
        .filter((t) => t.length > 0)
        .slice(0, 8);
      const cleanTags = tags.length > 0 ? tags : undefined;
      if (input.id) {
        return {
          ...prev,
          stories: prev.stories.map((s) => (s.id === input.id ? { ...s, title: input.title.trim().slice(0, 100) || 'Untitled', body: input.body.trim().slice(0, 8000), date: input.date, tags: cleanTags, updatedAt: now } : s)),
        };
      }
      return {
        ...prev,
        stories: [{ id: uid('s'), title: input.title.trim().slice(0, 100) || 'Untitled', body: input.body.trim().slice(0, 8000), date: input.date, tags: cleanTags, createdAt: now }, ...prev.stories],
      };
    });
  }, []);

  const deleteStory = useCallback((id: string) => {
    setData((prev) => ({ ...prev, stories: prev.stories.filter((s) => s.id !== id) }));
  }, []);

  const addMemory = useCallback((text: string, kind: MemoryKind) => {
    const clean = text.trim().slice(0, 300);
    if (!clean) return;
    setData((prev) => ({
      ...prev,
      memories: [{ id: uid('mem'), text: clean, kind, createdAt: new Date().toISOString() }, ...prev.memories],
    }));
  }, []);

  const updateMemory = useCallback((id: string, text: string, kind: MemoryKind) => {
    setData((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, text: text.trim().slice(0, 300), kind } : m)),
    }));
  }, []);

  const deleteMemory = useCallback((id: string) => {
    setData((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
  }, []);

  const clearMemories = useCallback(() => {
    setData((prev) => ({ ...prev, memories: [] }));
  }, []);

  const completeLesson = useCallback((lessonId: string, title: string) => {
    setData((prev) => {
      const lessonIndex = LESSONS.findIndex((lesson) => lesson.id === lessonId);
      if (lessonIndex < 0 || (prev.planet.quizScores[lessonId] ?? 0) < 75) return prev;
      if (lessonIndex > 0) {
        const previous = LESSONS[lessonIndex - 1];
        if (!prev.planet.lessonsRead.includes(previous.id) || (prev.planet.quizScores[previous.id] ?? 0) < 75) return prev;
      }
      if (prev.planet.lessonsRead.includes(lessonId)) return prev;
      const nextPlanet: PlanetState = {
        ...prev.planet,
        totalXp: prev.planet.totalXp + 15,
        resources: addResources(prev.planet.resources, { knowledge: 3, life: 0, energy: 0, matter: 0 }),
        earned: addResources(prev.planet.earned, { knowledge: 3, life: 0, energy: 0, matter: 0 }),
        lessonsRead: [...prev.planet.lessonsRead, lessonId],
      };
      const logs: PlanetLog[] = [makeLog('lesson', title, 15, { knowledge: 3 })];
      logLevels(prev.planet, nextPlanet, logs);
      const planetWithLog = { ...nextPlanet, log: [...prev.planet.log, ...logs].slice(-120) };
      return {
        ...prev,
        planet: syncLivingPlanet(planetWithLog, planetWithLog.builds, prev.activities, nextPlanet.lessonsRead, new Date().toISOString()),
      };
    });
  }, []);

  const saveQuizScore = useCallback((lessonId: string, score: number) => {
    setData((prev) => ({
      ...prev,
      planet: {
        ...prev.planet,
        quizScores: { ...prev.planet.quizScores, [lessonId]: Math.max(prev.planet.quizScores[lessonId] ?? 0, score) },
      },
    }));
  }, []);

  const setAi = useCallback((settings: AiSettings) => {
    setData((prev) => ({ ...prev, ai: settings }));
  }, []);

  const setPrefs = useCallback((patch: Omit<Partial<Prefs>, 'notifications'> & { notifications?: Partial<Prefs['notifications']> }) => {
    setData((prev) => ({
      ...prev,
      prefs: {
        ...prev.prefs,
        ...patch,
        notifications: { ...prev.prefs.notifications, ...(patch.notifications ?? {}) },
      },
    }));
  }, []);

  const addCustomCategory = useCallback((name: string): string | null => {
    const clean = name.trim().slice(0, 30);
    if (!clean) return null;
    let id: string | null = null;
    setData((prev) => {
      const exists = [...prev.customCategories].some((c) => c.name === clean);
      if (exists) return prev;
      const cat = makeCustomCategory(clean, prev.customCategories.length);
      id = cat.id;
      return { ...prev, customCategories: [...prev.customCategories, cat] };
    });
    return id;
  }, []);

  const removeCustomCategory = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      customCategories: prev.customCategories.filter((c) => c.id !== id),
      activities: prev.activities.map((a) => (a.category === id ? { ...a, category: 'learn' } : a)),
    }));
  }, []);

  const loadSample = useCallback(() => {
    setData((prev) => ({
      ...makeSampleData(langOf(prev)),
      prefs: prev.prefs,
      ai: prev.ai,
    }));
  }, []);

  const resetAll = useCallback(() => {
    setData((prev) => {
      const fresh = emptyData();
      return { ...fresh, prefs: prev.prefs, ai: prev.ai };
    });
  }, []);

  const replaceAll = useCallback((incoming: AppData) => {
    setData({ ...incoming, version: 2 });
  }, []);

  const categories = useMemo<Category[]>(() => [...CATEGORIES, ...data.customCategories], [data.customCategories]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      categories,
      toast,
      notify,
      addActivity,
      updateActivity,
      deleteActivity,
      claimMission,
      upgradeBranch,
      purchaseBuild,
      placeBuild,
      moveBuild,
      removeBuild,
      addPersonalMission,
      deletePersonalMission,
      addEvent,
      deleteEvent,
      addInnerNote,
      deleteInnerNote,
      saveStory,
      deleteStory,
      addMemory,
      updateMemory,
      deleteMemory,
      clearMemories,
      completeLesson,
      saveQuizScore,
      setAi,
      setPrefs,
      addCustomCategory,
      removeCustomCategory,
      loadSample,
      resetAll,
      replaceAll,
    }),
    [
      data,
      categories,
      toast,
      notify,
      addActivity,
      updateActivity,
      deleteActivity,
      claimMission,
      upgradeBranch,
      purchaseBuild,
      placeBuild,
      moveBuild,
      removeBuild,
      addPersonalMission,
      deletePersonalMission,
      addEvent,
      deleteEvent,
      addInnerNote,
      deleteInnerNote,
      saveStory,
      deleteStory,
      addMemory,
      updateMemory,
      deleteMemory,
      clearMemories,
      completeLesson,
      saveQuizScore,
      setAi,
      setPrefs,
      addCustomCategory,
      removeCustomCategory,
      loadSample,
      resetAll,
      replaceAll,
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

export function useAppOptional(): AppContextValue | null {
  return useContext(AppContext);
}

export type { BranchId, Category, Importance, InnerNote, PersonalEvent, PersonalMission, Story };
export { BRANCHES, categoryOf, emptyData, emptyPlanet, hasResources };
