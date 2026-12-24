export type CategoryId = 'mind' | 'body' | 'work' | 'art' | 'calm' | 'social';

export type Importance = 1 | 2 | 3 | 4 | 5;

/** یک فعالیت واقعی که کاربر ثبت کرده است. */
export interface Activity {
  id: string;
  title: string;
  note?: string;
  category: CategoryId;
  /** تاریخ به شکل YYYY-MM-DD */
  date: string;
  /** ساعت شروع به شکل HH:MM (اختیاری) */
  startTime?: string;
  /** ساعت پایان به شکل HH:MM (اختیاری) */
  endTime?: string;
  /** مدت فعالیت به دقیقه */
  minutes: number;
  importance: Importance;
  /** پاداش‌هایی که این فعالیت به سیاره داده است */
  xp: number;
  crystals: number;
  stardust: number;
  createdAt: string;
}

export type LogKind = 'level' | 'stage' | 'mission' | 'lesson' | 'note';

/** یک رویداد در تاریخچهٔ تکامل سیاره. */
export interface PlanetLog {
  id: string;
  date: string;
  kind: LogKind;
  text: string;
  xp?: number;
}

export interface PlanetState {
  totalXp: number;
  crystals: number;
  stardust: number;
  /** شناسهٔ مأموریت‌های دریافت‌شده: «تاریخ|شناسه» */
  missionsDone: string[];
  lessonsRead: string[];
  log: PlanetLog[];
}

export interface AppData {
  version: 1;
  activities: Activity[];
  planet: PlanetState;
  /** اگر کاربر با داده نمونه شروع کرده باشد */
  sampleActive: boolean;
}
