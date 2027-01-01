import type {
  Activity,
  AppData,
  BuildRegion,
  BuildCategoryId,
  BuildItemId,
  PlanetSeed,
  AiSettings,
  BranchId,
  Category,
  Importance,
  InnerNote,
  Lang,
  Memory,
  MemoryKind,
  MotionPref,
  PersonalEvent,
  PersonalMission,
  PlanetLog,
  PlanetState,
  PlanetDiscovery,
  PlanetSettler,
  PlanetStarTree,
  SettlerGroupId,
  Prefs,
  QualityPref,
  Resources,
  Story,
  ThemeId,
  TimeMode,
} from '../types';
import { CATEGORIES, BRANCHES, MAX_BRANCH_LEVEL } from './game';
import { isValidDateKey, todayKey } from './date';
import { clampResources, ZERO_RESOURCES } from './scoring';

const KEY_V2 = 'oryth:data:v2';
const KEY_V1 = 'oryth:data:v1';

export const DEFAULT_AI: AiSettings = {
  provider: 'local',
  via: 'direct',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini',
};

export const DEFAULT_PREFS: Prefs = {
  language: 'fa',
  theme: 'amber',
  themeChosen: false,
  motion: 'full',
  quality: 'auto',
  notifications: {
    missionReminders: false,
    dailySummary: false,
    activityReminders: false,
    events: false,
  },
};

export function defaultPrefs(): Prefs {
  return { ...DEFAULT_PREFS, notifications: { ...DEFAULT_PREFS.notifications } };
}

function makePlanetSeed(): PlanetSeed {
  return [Math.random() * 31, Math.random() * 31, Math.random() * 31];
}

export function emptyPlanet(): PlanetState {
  return {
    totalXp: 0,
    seed: makePlanetSeed(),
    builds: [],
    purchasedBuilds: {},
    resources: { ...ZERO_RESOURCES },
    earned: { ...ZERO_RESOURCES },
    dev: { nature: 0, science: 0, infrastructure: 0, exploration: 0 },
    missionsDone: [],
    lessonsRead: [],
    quizScores: {},
    log: [],
  };
}

export function emptyData(): AppData {
  return {
    version: 2,
    activities: [],
    planet: emptyPlanet(),
    customCategories: [],
    personalMissions: [],
    events: [],
    innerNotes: [],
    stories: [],
    memories: [],
    ai: { ...DEFAULT_AI },
    prefs: defaultPrefs(),
    sampleActive: false,
  };
}

export function loadData(): AppData {
  try {
    const rawV2 = localStorage.getItem(KEY_V2);
    if (rawV2) {
      const parsed = sanitizeData(JSON.parse(rawV2));
      if (parsed) return parsed;
    }
    // مهاجرت ایمن از نسخهٔ ۱: کلید قدیمی پاک نمی‌شود
    const rawV1 = localStorage.getItem(KEY_V1);
    if (rawV1) {
      const migrated = migrateV1(JSON.parse(rawV1));
      if (migrated) {
        saveData(migrated);
        return migrated;
      }
    }
  } catch {
    // داده خراب است؛ برنامه با حافظهٔ خالی ادامه می‌دهد
  }
  return emptyData();
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(KEY_V2, JSON.stringify(data));
    return true;
  } catch {
    // حافظه پر است یا دسترسی نیست؛ برنامه بدون ذخیره هم کار می‌کند
    return false;
  }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const toInt = (v: unknown, fallback = 0) => (isNum(v) ? Math.round(v) : fallback);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function cleanTime(t: unknown): string | undefined {
  return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : undefined;
}

function sanitizeResources(raw: unknown): Resources {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    knowledge: Math.max(0, toInt(r.knowledge)),
    life: Math.max(0, toInt(r.life)),
    energy: Math.max(0, toInt(r.energy)),
    matter: Math.max(0, toInt(r.matter)),
  };
}

function sanitizeCategory(raw: unknown): Category | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id, 40);
  const name = str(r.name, 30);
  if (!id || !name) return null;
  const w = sanitizeResources(r.weights);
  const sum = w.knowledge + w.life + w.energy + w.matter;
  const weights = sum > 0 ? w : { knowledge: 0.25, life: 0.25, energy: 0.25, matter: 0.25 };
  if (sum > 0) {
    weights.knowledge = w.knowledge / sum;
    weights.life = w.life / sum;
    weights.energy = w.energy / sum;
    weights.matter = w.matter / sum;
  }
  return {
    id,
    name,
    icon: str(r.icon, 4) || '✧',
    color: /^#[0-9a-fA-F]{3,8}$/.test(String(r.color)) ? String(r.color) : '#7cc8ff',
    weights,
    custom: true,
  };
}

function sanitizeActivity(raw: unknown): Activity | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title, 80);
  if (!title) return null;
  const date = typeof r.date === 'string' && isValidDateKey(r.date) ? r.date : null;
  if (!date) return null;
  const modeRaw = r.timeMode;
  const timeMode: TimeMode = modeRaw === 'timer' || modeRaw === 'manual' || modeRaw === 'none' ? modeRaw : 'none';
  const imp = Math.round(Number(r.importance));
  const importance = (imp >= 1 && imp <= 5 ? imp : 3) as Importance;
  const minutesRaw = toInt(r.minutes);
  const minutes = timeMode === 'none' ? 0 : Math.max(0, Math.min(24 * 60, minutesRaw));
  return {
    id: str(r.id, 60) || `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    note: str(r.note, 400) || undefined,
    category: str(r.category, 40) || 'learn',
    date,
    startTime: cleanTime(r.startTime),
    endTime: cleanTime(r.endTime),
    minutes,
    timeMode,
    completed: r.completed !== false,
    importance,
    xp: Math.max(0, toInt(r.xp)),
    resources: sanitizeResources(r.resources),
    aiAssisted: r.aiAssisted === true,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
  };
}

function sanitizePlanetSeed(raw: unknown): PlanetSeed {
  if (Array.isArray(raw) && raw.length === 3 && raw.every((v) => isNum(v))) {
    const values = raw.map((v) => Math.max(-10000, Math.min(10000, v))) as PlanetSeed;
    if (Math.hypot(...values) > 0.001) return values;
  }
  // Preserve the procedural seed used by older installations before it moved
  // into the synchronized planet record.
  try {
    const legacy = localStorage.getItem('oryth-planet-seed-v1');
    if (legacy) {
      const parsed: unknown = JSON.parse(legacy);
      if (Array.isArray(parsed) && parsed.length === 3 && parsed.every((v) => isNum(v)) && Math.hypot(...parsed) > 0.001) {
        return parsed as PlanetSeed;
      }
    }
  } catch { /* use a new stable seed below */ }
  return makePlanetSeed();
}

function sanitizeBuildRegions(raw: unknown): BuildRegion[] {
  if (!Array.isArray(raw)) return [];
  const allowedCategories: BuildCategoryId[] = ['plants', 'infrastructure', 'science', 'exploration'];
  const allowedItems: BuildItemId[] = [
    'grove', 'orchard', 'wetland', 'settlement', 'solar-grid', 'city-district',
    'laboratory', 'observatory', 'research-campus', 'outpost', 'rover-base', 'orbital-relay',
  ];
  return raw
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map((entry): BuildRegion | null => {
      const category = entry.category as BuildCategoryId;
      const itemId = entry.itemId as BuildItemId;
      const positionRaw = entry.position;
      if (!allowedCategories.includes(category) || !allowedItems.includes(itemId)) return null;
      const expectedCategory: Record<BuildItemId, BuildCategoryId> = {
        grove: 'plants', orchard: 'plants', wetland: 'plants',
        settlement: 'infrastructure', 'solar-grid': 'infrastructure', 'city-district': 'infrastructure',
        laboratory: 'science', observatory: 'science', 'research-campus': 'science',
        outpost: 'exploration', 'rover-base': 'exploration', 'orbital-relay': 'exploration',
      };
      if (expectedCategory[itemId] !== category) return null;
      if (!Array.isArray(positionRaw) || positionRaw.length !== 3 || !positionRaw.every((v) => isNum(v))) return null;
      const vector = positionRaw.map((v) => Math.max(-1, Math.min(1, v))) as PlanetSeed;
      const length = Math.hypot(...vector);
      if (length < 0.001) return null;
      const position = vector.map((v) => v / length) as PlanetSeed;
      const units = Math.max(1, Math.min(100, toInt(entry.units, 1)));
      return {
        id: str(entry.id, 80) || `region-${Math.random().toString(36).slice(2, 10)}`,
        category,
        itemId,
        position,
        units,
        radius: Math.max(0.035, Math.min(0.2, isNum(entry.radius) ? entry.radius : 0.045 + (units - 1) * 0.004)),
        createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      };
    })
    .filter((region): region is BuildRegion => region !== null)
    .slice(0, 300);
}

function sanitizePurchasedBuilds(raw: unknown): Partial<Record<BuildItemId, number>> {
  if (!raw || typeof raw !== 'object') return {};
  const allowed: BuildItemId[] = ['grove','orchard','wetland','settlement','solar-grid','city-district','laboratory','observatory','research-campus','outpost','rover-base','orbital-relay'];
  const source = raw as Record<string, unknown>;
  const result: Partial<Record<BuildItemId, number>> = {};
  for (const id of allowed) {
    const count = Math.max(0, Math.min(999, toInt(source[id])));
    if (count > 0) result[id] = count;
  }
  return result;
}

function sanitizePlanet(raw: unknown): PlanetState {
  if (!raw || typeof raw !== 'object') return emptyPlanet();
  const r = raw as Record<string, unknown>;
  const devRaw = (r.dev && typeof r.dev === 'object' ? r.dev : {}) as Record<string, unknown>;
  const dev = {} as Record<BranchId, number>;
  for (const b of BRANCHES) dev[b.id] = Math.max(0, Math.min(MAX_BRANCH_LEVEL, toInt(devRaw[b.id])));
  const quizRaw = (r.quizScores && typeof r.quizScores === 'object' ? r.quizScores : {}) as Record<string, unknown>;
  const quizScores: Record<string, number> = {};
  for (const [k, v] of Object.entries(quizRaw)) if (isNum(v)) quizScores[k] = Math.max(0, Math.min(100, Math.round(v)));
  const logs: PlanetLog[] = Array.isArray(r.log)
    ? r.log
        .filter((l): l is Record<string, unknown> => !!l && typeof l === 'object')
        .map((l) => ({
          id: str(l.id, 60) || `l-${Math.random().toString(36).slice(2, 8)}`,
          date: typeof l.date === 'string' && isValidDateKey(l.date) ? l.date : todayKey(),
          kind: (['level', 'stage', 'mission', 'lesson', 'note', 'build', 'story'] as const).includes(l.kind as never)
            ? (l.kind as PlanetLog['kind'])
            : 'note',
          text: str(l.text, 200),
          xp: isNum(l.xp) ? l.xp : undefined,
          resources: l.resources && typeof l.resources === 'object' ? sanitizeResources(l.resources) : undefined,
        }))
        .filter((l) => l.text)
        .slice(-120)
    : [];
  const rawMissionKeys = strList(r.missionsDone);
  let invalidPlanetXp = 0;
  let invalidPlanetMatter = 0;
  let invalidPlanetEnergy = 0;
  const missionsDone = rawMissionKeys.filter((key) => {
    if (!key.startsWith('planet|')) return true;
    const [, branch, levelText] = key.split('|');
    const level = Number(levelText);
    if (!(branch in dev) || !Number.isInteger(level) || level < 1) return false;
    if (level <= dev[branch as BranchId]) return true;

    // Earlier versions marked the next planet upgrade complete before it was built.
    // Revoke that unearned claim once while sanitizing the saved data.
    invalidPlanetXp += Math.round((20 + level * 10) * 0.2);
    invalidPlanetMatter += Math.max(1, Math.round(level * 0.3));
    invalidPlanetEnergy += Math.max(1, Math.round(Math.min(3, level) * 0.3));
    return false;
  });
  const rawResources = sanitizeResources(r.resources);
  const resources = clampResources({
    ...rawResources,
    matter: Math.max(0, rawResources.matter - invalidPlanetMatter),
    energy: Math.max(0, rawResources.energy - invalidPlanetEnergy),
  });
  const rawEarned = sanitizeResources(r.earned);
  const earnedRaw = {
    ...rawEarned,
    matter: Math.max(0, rawEarned.matter - invalidPlanetMatter),
    energy: Math.max(0, rawEarned.energy - invalidPlanetEnergy),
  };
  const earned: Resources = {
    knowledge: Math.max(earnedRaw.knowledge, resources.knowledge),
    life: Math.max(earnedRaw.life, resources.life),
    energy: Math.max(earnedRaw.energy, resources.energy),
    matter: Math.max(earnedRaw.matter, resources.matter),
  };
  const discoveries: PlanetDiscovery[] = Array.isArray(r.discoveries)
    ? r.discoveries
        .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
        .map((entry) => ({
          synergyId: str(entry.synergyId, 60),
          buildIds: Array.isArray(entry.buildIds)
            ? [str(entry.buildIds[0], 80), str(entry.buildIds[1], 80)] as [string, string]
            : ['', ''] as [string, string],
          discoveredAt: typeof entry.discoveredAt === 'string' ? entry.discoveredAt : new Date().toISOString(),
        }))
        .filter((entry) => !!entry.synergyId && !!entry.buildIds[0] && !!entry.buildIds[1])
        .slice(-100)
    : [];
  const settlersRaw = (r.settlers && typeof r.settlers === 'object' ? r.settlers : {}) as Record<string, unknown>;
  const settlers: Partial<Record<SettlerGroupId, PlanetSettler>> = {};
  const settlerIds: SettlerGroupId[] = ['forest-guardians', 'star-readers', 'explorers'];
  for (const groupId of settlerIds) {
    const rawSettler = settlersRaw[groupId];
    if (!rawSettler || typeof rawSettler !== 'object') continue;
    const entry = rawSettler as Record<string, unknown>;
    const homeRaw = entry.homePosition;
    if (!Array.isArray(homeRaw) || homeRaw.length !== 3 || !homeRaw.every((v) => isNum(v))) continue;
    const homeVector = homeRaw.map((v) => Math.max(-1, Math.min(1, v))) as PlanetSeed;
    const homeLength = Math.hypot(...homeVector);
    if (homeLength < 0.001) continue;
    const requests = Array.isArray(entry.requests)
      ? entry.requests.filter((request): request is Record<string, unknown> => !!request && typeof request === 'object')
          .map((request) => ({
            id: str(request.id, 80),
            kind: (['category', 'minutes', 'lesson', 'activity'] as const).includes(request.kind as never)
              ? request.kind as 'category' | 'minutes' | 'lesson' | 'activity'
              : 'activity' as const,
            category: str(request.category, 40),
            target: Math.max(1, Math.min(100000, toInt(request.target, 1))),
            issuedAt: typeof request.issuedAt === 'string' ? request.issuedAt : new Date().toISOString(),
            completedAt: typeof request.completedAt === 'string' ? request.completedAt : undefined,
            baselineLessonIds: strList(request.baselineLessonIds).slice(0, 500),
          }))
          .filter((request) => !!request.id)
          .slice(0, 3)
      : [];
    settlers[groupId] = {
      groupId,
      regionIds: strList(entry.regionIds).slice(0, 4),
      homePosition: homeVector.map((v) => v / homeLength) as PlanetSeed,
      arrivedAt: typeof entry.arrivedAt === 'string' ? entry.arrivedAt : new Date().toISOString(),
      requests,
    };
  }
  const treeRaw = r.starTree && typeof r.starTree === 'object' ? r.starTree as Record<string, unknown> : null;
  const starTree: PlanetStarTree | undefined = treeRaw && typeof treeRaw.builtAt === 'string'
    ? {
        builtAt: treeRaw.builtAt,
        celebratedAt: typeof treeRaw.celebratedAt === 'string' ? treeRaw.celebratedAt : treeRaw.builtAt,
        fruitCount: Math.max(0, Math.min(10000, toInt(treeRaw.fruitCount))),
      }
    : undefined;
  return {
    totalXp: Math.max(0, toInt(r.totalXp) - invalidPlanetXp),
    seed: sanitizePlanetSeed(r.seed),
    builds: sanitizeBuildRegions(r.builds),
    purchasedBuilds: sanitizePurchasedBuilds(r.purchasedBuilds),
    resources,
    earned,
    dev,
    missionsDone,
    lessonsRead: strList(r.lessonsRead),
    quizScores,
    log: logs,
    discoveries,
    settlers,
    starTree,
  };
}

function sanitizeAi(raw: unknown): AiSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    provider: r.provider === 'openai' ? 'openai' : 'local',
    via: r.via === 'proxy' ? 'proxy' : 'direct',
    endpoint: str(r.endpoint, 300) || DEFAULT_AI.endpoint,
    apiKey: typeof r.apiKey === 'string' ? r.apiKey.slice(0, 400) : '',
    model: str(r.model, 60) || DEFAULT_AI.model,
  };
}

function sanitizePrefs(raw: unknown): Prefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const n = (r.notifications && typeof r.notifications === 'object' ? r.notifications : {}) as Record<string, unknown>;
  const language: Lang = r.language === 'en' ? 'en' : 'fa';
  const themes: ThemeId[] = ['cosmic', 'midnight', 'amber', 'ocean', 'forest', 'violet', 'crimson', 'arctic', 'emerald', 'solar'];
  const storedTheme: ThemeId = themes.includes(r.theme as ThemeId) ? (r.theme as ThemeId) : 'amber';
  const themeChosen = r.themeChosen === true;
  const theme: ThemeId = !themeChosen && storedTheme === 'cosmic' ? 'amber' : storedTheme;
  const motion: MotionPref = r.motion === 'reduced' ? 'reduced' : 'full';
  const quality: QualityPref = r.quality === 'high' || r.quality === 'low' ? r.quality : 'auto';
  return {
    language,
    theme,
    themeChosen,
    motion,
    quality,
    notifications: {
      missionReminders: n.missionReminders === true,
      dailySummary: n.dailySummary === true,
      activityReminders: n.activityReminders === true,
      events: n.events === true,
    },
  };
}

export function sanitizeData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.activities) || !r.planet || typeof r.planet !== 'object') return null;
  const base = emptyData();
  const activities = r.activities.map(sanitizeActivity).filter((a): a is Activity => a !== null);
  const customCategories = Array.isArray(r.customCategories)
    ? r.customCategories.map(sanitizeCategory).filter((c): c is Category => c !== null)
    : [];
  const personalMissions: PersonalMission[] = Array.isArray(r.personalMissions)
    ? r.personalMissions
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
        .map((m) => ({
          id: str(m.id, 60) || `pm-${Math.random().toString(36).slice(2, 8)}`,
          title: str(m.title, 80),
          description: str(m.description, 240) || undefined,
          metric: (m.metric === 'minutes' ? 'minutes' : 'count') as 'count' | 'minutes',
          category: str(m.category, 40) || 'any',
          target: Math.max(1, Math.min(10000, toInt(m.target, 1))),
          deadline: typeof m.deadline === 'string' && isValidDateKey(m.deadline) ? m.deadline : undefined,
          createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
          claimed: m.claimed === true,
        }))
        .filter((m) => m.title)
    : [];
  const events: PersonalEvent[] = Array.isArray(r.events)
    ? r.events
        .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
        .map((e) => ({
          id: str(e.id, 60) || `e-${Math.random().toString(36).slice(2, 8)}`,
          date: typeof e.date === 'string' && isValidDateKey(e.date) ? e.date : todayKey(),
          title: str(e.title, 80),
          note: str(e.note, 240) || undefined,
        }))
        .filter((e) => e.title)
    : [];
  const innerNotes: InnerNote[] = Array.isArray(r.innerNotes)
    ? r.innerNotes
        .filter((n): n is Record<string, unknown> => !!n && typeof n === 'object')
        .map((n) => ({
          id: str(n.id, 60) || `n-${Math.random().toString(36).slice(2, 8)}`,
          title: str(n.title, 80) || 'بی‌عنوان',
          body: str(n.body, 4000),
          mood: str(n.mood, 20) || undefined,
          date: typeof n.date === 'string' && isValidDateKey(n.date) ? n.date : todayKey(),
          createdAt: typeof n.createdAt === 'string' ? n.createdAt : new Date().toISOString(),
        }))
    : [];
  const stories: Story[] = Array.isArray(r.stories)
    ? r.stories
        .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
        .map((s) => ({
          id: str(s.id, 60) || `s-${Math.random().toString(36).slice(2, 8)}`,
          title: str(s.title, 100) || 'بی‌عنوان',
          body: str(s.body, 8000),
          date: typeof s.date === 'string' && isValidDateKey(s.date) ? s.date : todayKey(),
          tags: Array.isArray(s.tags)
            ? s.tags
                .filter((t): t is string => typeof t === 'string')
                .map((t) => t.trim().slice(0, 24))
                .filter((t) => t.length > 0)
                .slice(0, 8)
            : undefined,
          createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
          updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : undefined,
        }))
    : [];
  const memories: Memory[] = Array.isArray(r.memories)
    ? r.memories
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
        .map((m) => ({
          id: str(m.id, 60) || `mem-${Math.random().toString(36).slice(2, 8)}`,
          text: str(m.text, 300),
          kind: (['preference', 'goal', 'pattern', 'fact'] as const).includes(m.kind as MemoryKind)
            ? (m.kind as MemoryKind)
            : 'fact',
          createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
        }))
        .filter((m) => m.text)
    : [];
  return {
    ...base,
    version: 2,
    activities,
    planet: sanitizePlanet(r.planet),
    customCategories,
    personalMissions,
    events,
    innerNotes,
    stories,
    memories,
    ai: sanitizeAi(r.ai),
    prefs: sanitizePrefs(r.prefs),
    sampleActive: r.sampleActive === true,
  };
}

/* ---------- مهاجرت از نسخهٔ ۱ ---------- */

const V1_CATEGORY_MAP: Record<string, string> = {
  mind: 'learn',
  body: 'health',
  work: 'responsibility',
  art: 'art',
  calm: 'health',
  social: 'kindness',
};

const V1_WEIGHTS: Record<string, Resources> = {
  learn: { knowledge: 0.6, life: 0.1, energy: 0.2, matter: 0.1 },
  kindness: { knowledge: 0.1, life: 0.5, energy: 0.15, matter: 0.25 },
  health: { knowledge: 0.05, life: 0.35, energy: 0.45, matter: 0.15 },
  art: { knowledge: 0.3, life: 0.35, energy: 0.15, matter: 0.2 },
  environment: { knowledge: 0.15, life: 0.3, energy: 0.15, matter: 0.4 },
  responsibility: { knowledge: 0.15, life: 0.2, energy: 0.3, matter: 0.35 },
};

function migrateV1(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.activities)) return null;
  const planetRaw = (r.planet && typeof r.planet === 'object' ? r.planet : {}) as Record<string, unknown>;
  const prevCrystals = Math.max(0, toInt(planetRaw.crystals));
  const prevStardust = Math.max(0, toInt(planetRaw.stardust));
  const totalXp = Math.max(0, toInt(planetRaw.totalXp));

  const activities: Activity[] = [];
  for (const item of r.activities) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const oldCategory = String(a.category ?? 'mind');
    const newCategory = V1_CATEGORY_MAP[oldCategory] ?? 'learn';
    const minutes = Math.max(0, Math.min(24 * 60, toInt(a.minutes)));
    const oldXp = Math.max(0, toInt(a.xp));
    const weights = V1_WEIGHTS[newCategory];
    const pool = Math.round(oldXp * 0.7);
    const resources: Resources = {
      knowledge: Math.round(pool * weights.knowledge),
      life: Math.round(pool * weights.life),
      energy: Math.round(pool * weights.energy),
      matter: Math.round(pool * weights.matter),
    };
    const imp = Math.round(Number(a.importance));
    const start = cleanTime(a.startTime);
    const end = cleanTime(a.endTime);
    activities.push({
      id: str(a.id, 60) || `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      title: str(a.title, 80) || 'فعالیت',
      note: str(a.note, 400) || undefined,
      category: newCategory,
      date: typeof a.date === 'string' && isValidDateKey(a.date) ? a.date : todayKey(),
      startTime: start,
      endTime: end,
      minutes,
      timeMode: start || end ? 'manual' : 'none',
      completed: true,
      importance: (imp >= 1 && imp <= 5 ? imp : 3) as Importance,
      xp: oldXp,
      resources,
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
    });
  }

  // منابع به‌دست‌آمده از فعالیت‌ها + هدیهٔ کریستال/غبار قدیمی
  const earned: Resources = {
    knowledge: prevCrystals,
    life: prevCrystals,
    energy: prevStardust,
    matter: prevStardust,
  };
  for (const a of activities) {
    earned.knowledge += a.resources.knowledge;
    earned.life += a.resources.life;
    earned.energy += a.resources.energy;
    earned.matter += a.resources.matter;
  }
  const log: PlanetLog[] = Array.isArray(planetRaw.log)
    ? planetRaw.log
        .filter((l): l is Record<string, unknown> => !!l && typeof l === 'object')
        .map((l) => ({
          id: str(l.id, 60) || `l-${Math.random().toString(36).slice(2, 8)}`,
          date: typeof l.date === 'string' && isValidDateKey(l.date) ? l.date : todayKey(),
          kind: 'note' as const,
          text: str(l.text, 200),
          xp: isNum(l.xp) ? l.xp : undefined,
        }))
        .filter((l) => l.text)
    : [];
  log.push({ id: `l-mig-${Date.now().toString(36)}`, date: todayKey(), kind: 'note', text: 'داده‌های نسخهٔ قبل به نسخهٔ تازه منتقل شد' });

  const data = emptyData();
  data.activities = activities;
  data.planet = {
    ...emptyPlanet(),
    totalXp,
    resources: { ...earned },
    earned,
    missionsDone: strList(planetRaw.missionsDone),
    lessonsRead: strList(planetRaw.lessonsRead),
    log: log.slice(-120),
  };
  data.sampleActive = r.sampleActive === true;
  return data;
}

export { CATEGORIES as DEFAULT_CATEGORIES };

export function exportBackup(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function parseBackup(text: string): AppData | null {
  try {
    const parsed = JSON.parse(text);
    if (parsed && parsed.version === 1) return migrateV1(parsed);
    return sanitizeData(parsed);
  } catch {
    return null;
  }
}

export { ZERO_RESOURCES };
