export type ResourceId = 'knowledge' | 'life' | 'energy' | 'matter';
export type BranchId = 'nature' | 'science' | 'infrastructure' | 'exploration';
export type Importance = 1 | 2 | 3 | 4 | 5;
export type TimeMode = 'timer' | 'manual' | 'none';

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

export type LogKind = 'level' | 'stage' | 'mission' | 'lesson' | 'note' | 'build' | 'story';

/** یک رویداد در تاریخچهٔ تکامل سیاره. */
export interface PlanetLog {
  id: string;
  date: string;
  kind: LogKind;
  text: string;
  xp?: number;
  resources?: Partial<Resources>;
}

export interface PlanetState {
  totalXp: number;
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

export interface AiSettings {
  /** local = دستیار محلی بدون اینترنت؛ openai = سرویس سازگار با OpenAI */
  provider: 'local' | 'openai';
  endpoint: string;
  apiKey: string;
  model: string;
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
  sampleActive: boolean;
}
