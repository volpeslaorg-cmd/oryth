export type ResourceId = 'knowledge' | 'life' | 'energy' | 'matter';
export type BranchId = 'nature' | 'science' | 'infrastructure' | 'exploration';
export type BuildCategoryId = 'plants' | 'infrastructure' | 'science' | 'exploration';
export type BuildItemId =
  | 'grove' | 'orchard' | 'wetland'
  | 'settlement' | 'solar-grid' | 'city-district'
  | 'laboratory' | 'observatory' | 'research-campus'
  | 'outpost' | 'rover-base' | 'orbital-relay';
export type PlanetSeed = [number, number, number];

export interface BuildRegion {
  id: string;
  category: BuildCategoryId;
  itemId: BuildItemId;
  /** Unit vector in the planet's local coordinate space. */
  position: PlanetSeed;
  /** Number of times this exact build was placed in this regional cluster. */
  units: number;
  /** Tangent-plane visual radius, in planet radii. */
  radius: number;
  createdAt: string;
  updatedAt: string;
}
export type Importance = 1 | 2 | 3 | 4 | 5;
export type TimeMode = 'timer' | 'manual' | 'none';

export type Lang = 'fa' | 'en';
export type ThemeId = 'cosmic' | 'midnight' | 'amber' | 'ocean' | 'forest' | 'violet' | 'crimson' | 'arctic' | 'emerald' | 'solar';
export type MotionPref = 'full' | 'reduced';
export type QualityPref = 'auto' | 'high' | 'low';

export type Resources = Record<ResourceId, number>;

/** یک دستهٔ فعالیت. شش دستهٔ اصلی از پیش تعریف شده‌اند و کاربر می‌تواند دستهٔ دلخواه بسازد. */
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  /** سهم هر منبع از پاداش این دسته (مجموع ۱) */
  weights: Resources;
  custom?: boolean;
}

/** یک فعالیت واقعی که کاربر ثبت کرده است. */
export interface Activity {
  id: string;
  title: string;
  note?: string;
  category: string;
  /** تاریخ محلی به شکل YYYY-MM-DD */
  date: string;
  startTime?: string;
  endTime?: string;
  /** مدت به دقیقه؛ اگر زمان ثبت نشده باشد ۰ است */
  minutes: number;
  timeMode: TimeMode;
  completed: boolean;
  importance: Importance;
  /** پاداش‌هایی که موتور امتیازدهی برای این فعالیت حساب کرده است */
  xp: number;
  resources: Resources;
  aiAssisted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type LogKind = 'level' | 'mission' | 'lesson' | 'note' | 'build' | 'story';

/** یک رویداد در تاریخچهٔ تکامل سیاره. */
export interface PlanetLog {
  id: string;
  date: string;
  kind: LogKind;
  text: string;
  xp?: number;
  resources?: Partial<Resources>;
}

export type SettlerGroupId = 'forest-guardians' | 'star-readers' | 'explorers';

export interface PlanetDiscovery {
  synergyId: string;
  buildIds: [string, string];
  discoveredAt: string;
}

export interface SettlerRequest {
  id: string;
  kind: 'category' | 'minutes' | 'lesson' | 'activity';
  category: string;
  target: number;
  issuedAt: string;
  completedAt?: string;
  baselineLessonIds?: string[];
}

export interface PlanetSettler {
  groupId: SettlerGroupId;
  regionIds: string[];
  homePosition: PlanetSeed;
  arrivedAt: string;
  requests: SettlerRequest[];
}

export interface PlanetStarTree {
  builtAt: string;
  celebratedAt: string;
  fruitCount: number;
}

export interface PlanetState {
  totalXp: number;
  /** Stable per-planet procedural seed, synchronized with the account. */
  seed: PlanetSeed;
  /** User-placed build regions; never generated automatically. */
  builds: BuildRegion[];
  /** Purchased build inventory; one unit is consumed for each placement. */
  purchasedBuilds: Partial<Record<BuildItemId, number>>;
  /** منابع قابل خرج */
  resources: Resources;
  /** مجموع منابعی که تاکنون به دست آمده */
  earned: Resources;
  /** سطح هر شاخهٔ توسعه (۰ تا ۸) */
  dev: Record<BranchId, number>;
  /** شناسهٔ مأموریت‌های دریافت‌شده */
  missionsDone: string[];
  lessonsRead: string[];
  quizScores: Record<string, number>;
  log: PlanetLog[];
  /** Optional living-world progress; absent in older saves. */
  discoveries?: PlanetDiscovery[];
  settlers?: Partial<Record<SettlerGroupId, PlanetSettler>>;
  starTree?: PlanetStarTree;
}

export interface PersonalMission {
  id: string;
  title: string;
  description?: string;
  metric: 'count' | 'minutes';
  category: string | 'any';
  target: number;
  deadline?: string;
  createdAt: string;
  claimed: boolean;
}

export interface PersonalEvent {
  id: string;
  date: string;
  title: string;
  note?: string;
}

export interface InnerNote {
  id: string;
  title: string;
  body: string;
  mood?: string;
  date: string;
  createdAt: string;
}

export interface Story {
  id: string;
  title: string;
  body: string;
  date: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export type MemoryKind = 'preference' | 'goal' | 'pattern' | 'fact';

export interface Memory {
  id: string;
  text: string;
  kind: MemoryKind;
  createdAt: string;
}

/**
 * تنظیمات همراه هوشمند.
 * - provider = local: دستیار محلی بدون اینترنت.
 * - provider = openai با via = direct: کلید کاربر روی همین دستگاه می‌ماند و درخواست مستقیم به سرویس می‌رود.
 * - provider = openai با via = proxy: فقط نشانی یک سرور واسط ذخیره می‌شود؛ کلید سرویس روی سرور می‌ماند.
 */
export interface AiSettings {
  provider: 'local' | 'openai';
  via: 'direct' | 'proxy';
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface NotificationPrefs {
  missionReminders: boolean;
  dailySummary: boolean;
  activityReminders: boolean;
  events: boolean;
}

export interface Prefs {
  language: Lang;
  theme: ThemeId;
  themeChosen?: boolean;
  motion: MotionPref;
  quality: QualityPref;
  notifications: NotificationPrefs;
}

export interface AppData {
  version: 2;
  activities: Activity[];
  planet: PlanetState;
  customCategories: Category[];
  personalMissions: PersonalMission[];
  events: PersonalEvent[];
  innerNotes: InnerNote[];
  stories: Story[];
  memories: Memory[];
  ai: AiSettings;
  prefs: Prefs;
  sampleActive: boolean;
}
