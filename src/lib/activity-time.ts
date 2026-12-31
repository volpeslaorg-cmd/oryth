import type { Activity, TimeMode } from '../types';
import { addDays, isValidDateKey, todayKey } from './date';

export interface ActivityTimeInput {
  date: string;
  startTime?: string;
  endTime?: string;
  minutes: number;
  timeMode: TimeMode;
}

interface Interval {
  start: number;
  end: number;
}

function clockMinutes(value?: string): number | null {
  if (!value || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function dayStart(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).getTime();
}

function manualInterval(value: Pick<ActivityTimeInput, 'date' | 'startTime' | 'endTime' | 'timeMode'>): Interval | null {
  if (value.timeMode !== 'manual' || !isValidDateKey(value.date)) return null;
  const startMinute = clockMinutes(value.startTime);
  const endMinute = clockMinutes(value.endTime);
  if (startMinute === null || endMinute === null || startMinute === endMinute) return null;
  const start = dayStart(value.date) + startMinute * 60_000;
  let end = dayStart(value.date) + endMinute * 60_000;
  if (endMinute < startMinute) end += 86_400_000;
  return { start, end };
}

function dailySegments(value: ActivityTimeInput): Array<{ day: string; minutes: number }> {
  const interval = manualInterval(value);
  if (!interval) {
    return [{ day: value.date, minutes: value.timeMode === 'none' || !Number.isFinite(value.minutes) ? 0 : Math.max(0, Math.round(value.minutes)) }];
  }
  const startDay = new Date(interval.start);
  const endDay = new Date(interval.end - 1);
  const firstKey = `${startDay.getFullYear()}-${String(startDay.getMonth() + 1).padStart(2, '0')}-${String(startDay.getDate()).padStart(2, '0')}`;
  const lastKey = `${endDay.getFullYear()}-${String(endDay.getMonth() + 1).padStart(2, '0')}-${String(endDay.getDate()).padStart(2, '0')}`;
  if (firstKey === lastKey) return [{ day: firstKey, minutes: (interval.end - interval.start) / 60_000 }];
  const firstEnd = dayStart(addDays(firstKey, 1));
  return [
    { day: firstKey, minutes: (firstEnd - interval.start) / 60_000 },
    { day: lastKey, minutes: (interval.end - firstEnd) / 60_000 },
  ];
}

export interface ActivityTimeValidation {
  overLimitDate: string | null;
  overlaps: boolean;
  futureTime: boolean;
  zeroManualDuration: boolean;
}

export function validateActivityTime(
  activities: Activity[],
  candidate: ActivityTimeInput,
  excludeId?: string,
): ActivityTimeValidation {
  const totals = new Map<string, number>();
  for (const activity of activities) {
    if (activity.id === excludeId) continue;
    for (const segment of dailySegments(activity)) {
      totals.set(segment.day, (totals.get(segment.day) ?? 0) + segment.minutes);
    }
  }
  for (const segment of dailySegments(candidate)) {
    totals.set(segment.day, (totals.get(segment.day) ?? 0) + segment.minutes);
  }
  const overLimitDate = [...totals.entries()].find(([, minutes]) => minutes > 24 * 60 + 1e-7)?.[0] ?? null;

  const candidateInterval = manualInterval(candidate);
  const overlaps = candidateInterval ? activities.some((activity) => {
    if (activity.id === excludeId) return false;
    const other = manualInterval(activity);
    return !!other && candidateInterval.start < other.end && candidateInterval.end > other.start;
  }) : false;

  const now = Date.now();
  const intervalFuture = candidateInterval
    ? candidateInterval.start > now || candidateInterval.end > now
    : false;
  const futureTime = candidate.date > todayKey() || intervalFuture;
  const zeroManualDuration = candidate.timeMode === 'manual' &&
    clockMinutes(candidate.startTime) !== null &&
    clockMinutes(candidate.endTime) !== null &&
    clockMinutes(candidate.startTime) === clockMinutes(candidate.endTime);

  return { overLimitDate, overlaps, futureTime, zeroManualDuration };
}
