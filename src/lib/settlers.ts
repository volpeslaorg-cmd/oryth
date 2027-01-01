import type { Activity, BuildRegion, PlanetSeed, PlanetSettler, SettlerGroupId, SettlerRequest } from '../types';
import { findActiveSynergies, type ActiveSynergy } from './synergies';
import { isLandPosition } from './planetLand';

export interface SettlerRequestTemplate {
  kind: SettlerRequest['kind'];
  category: string;
  target: number;
}

export const SETTLER_REQUESTS: Record<SettlerGroupId, readonly SettlerRequestTemplate[]> = {
  'forest-guardians': [
    { kind: 'category', category: 'environment', target: 1 },
    { kind: 'category', category: 'health', target: 1 },
    { kind: 'category', category: 'kindness', target: 1 },
  ],
  'star-readers': [
    { kind: 'minutes', category: 'learn', target: 20 },
    { kind: 'lesson', category: 'astronomy', target: 1 },
    { kind: 'category', category: 'learn', target: 1 },
  ],
  explorers: [
    { kind: 'minutes', category: 'health', target: 30 },
    { kind: 'category', category: 'responsibility', target: 1 },
    { kind: 'category', category: 'art', target: 1 },
  ],
};

const SETTLER_SYNERGY: Record<SettlerGroupId, ActiveSynergy['id']> = {
  'forest-guardians': 'forest-birds',
  'star-readers': 'sky-beam',
  explorers: 'rover-patrol',
};

function normalize(position: PlanetSeed): PlanetSeed {
  const length = Math.hypot(...position) || 1;
  return [position[0] / length, position[1] / length, position[2] / length];
}

function averagePosition(first: BuildRegion, second: BuildRegion): PlanetSeed {
  return normalize([
    first.position[0] + second.position[0],
    first.position[1] + second.position[1],
    first.position[2] + second.position[2],
  ]);
}

export function createEligibleSettlers(
  builds: readonly BuildRegion[],
  existing: Partial<Record<SettlerGroupId, PlanetSettler>> = {},
  now = new Date().toISOString(),
): Partial<Record<SettlerGroupId, PlanetSettler>> {
  const synergies = findActiveSynergies(builds);
  const result = { ...existing };
  const groups: SettlerGroupId[] = ['forest-guardians', 'star-readers', 'explorers'];
  for (const groupId of groups) {
    if (result[groupId]) continue;
    const synergy = synergies.find((entry) => entry.id === SETTLER_SYNERGY[groupId]);
    if (!synergy) continue;
    result[groupId] = {
      groupId,
      regionIds: [synergy.first.id, synergy.second.id],
      homePosition: (() => {
        const midpoint = averagePosition(synergy.first, synergy.second);
        return isLandPosition(midpoint) ? midpoint : normalize(synergy.first.position);
      })(),
      arrivedAt: now,
      requests: [],
    };
  }
  return result;
}

/** Issues exactly one request; the next one is not issued until this one is completed. */
export function issueNextSettlerRequest(
  settler: PlanetSettler,
  now = new Date().toISOString(),
  completedLessonIdsAtIssue: readonly string[] = [],
): PlanetSettler {
  if (settler.requests.some((request) => !request.completedAt) || settler.requests.length >= 3) return settler;
  const template = SETTLER_REQUESTS[settler.groupId][settler.requests.length];
  if (!template) return settler;
  const request: SettlerRequest = {
    id: `${settler.groupId}-request-${settler.requests.length + 1}`,
    ...template,
    issuedAt: now,
    ...(template.kind === 'lesson' ? { baselineLessonIds: [...completedLessonIdsAtIssue] } : {}),
  };
  return { ...settler, requests: [...settler.requests, request] };
}

function activityIsAfterIssue(activity: Activity, issuedAt: string): boolean {
  const createdAt = Date.parse(activity.createdAt);
  const issued = Date.parse(issuedAt);
  return Number.isFinite(createdAt) && Number.isFinite(issued) && createdAt > issued;
}

/** Only completed activities created after issue time can satisfy activity requests. */
export function isSettlerRequestSatisfied(
  request: SettlerRequest,
  activities: readonly Activity[],
  currentLessonIds: readonly string[] = [],
): boolean {
  if (request.completedAt) return true;
  if (request.kind === 'lesson') {
    const baseline = new Set(request.baselineLessonIds ?? []);
    return currentLessonIds.filter((lessonId) => !baseline.has(lessonId)).length >= request.target;
  }
  const eligible = activities.filter((activity) =>
    activity.completed && activityIsAfterIssue(activity, request.issuedAt));
  if (request.kind === 'minutes') {
    return eligible.filter((activity) => activity.category === request.category)
      .reduce((sum, activity) => sum + activity.minutes, 0) >= request.target;
  }
  return eligible.some((activity) => activity.category === request.category);
}

export function completeSettlerRequest(
  settler: PlanetSettler,
  requestId: string,
  completedAt = new Date().toISOString(),
): PlanetSettler {
  return {
    ...settler,
    requests: settler.requests.map((request) =>
      request.id === requestId && !request.completedAt ? { ...request, completedAt } : request),
  };
}

export function hasCompletedSettlerRequests(
  settlers: Partial<Record<SettlerGroupId, PlanetSettler>>,
  groupId: SettlerGroupId,
): boolean {
  const settler = settlers[groupId];
  return !!settler && settler.requests.length === 3 && settler.requests.every((request) => !!request.completedAt);
}

export function shouldBuildStarTree(settlers: Partial<Record<SettlerGroupId, PlanetSettler>>): boolean {
  return hasCompletedSettlerRequests(settlers, 'forest-guardians')
    && hasCompletedSettlerRequests(settlers, 'star-readers');
}

/** Re-evaluates only open requests; issuing a new request never creates a deadline. */
export function advanceSettlers(
  settlers: Partial<Record<SettlerGroupId, PlanetSettler>>,
  activities: readonly Activity[],
  lessonsRead: readonly string[],
  now = new Date().toISOString(),
): Partial<Record<SettlerGroupId, PlanetSettler>> {
  const next = { ...settlers };
  const groups: SettlerGroupId[] = ['forest-guardians', 'star-readers', 'explorers'];
  for (const groupId of groups) {
    let settler = next[groupId];
    if (!settler) continue;
    const open = settler.requests.find((request) => !request.completedAt);
    if (open && isSettlerRequestSatisfied(open, activities, lessonsRead)) {
      settler = completeSettlerRequest(settler, open.id, now);
    }
    if (!settler.requests.some((request) => !request.completedAt) && settler.requests.length < 3) {
      settler = issueNextSettlerRequest(settler, now, lessonsRead);
    }
    next[groupId] = settler;
  }
  return next;
}

/** The Star Tree grows one visible fruit for each completed lesson, capped for mobile rendering. */
export function getStarTreeFruitCount(completedLessonIds: readonly string[]): number {
  return Math.min(12, Math.max(1, completedLessonIds.length));
}
