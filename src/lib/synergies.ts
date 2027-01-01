import type { BuildItemId, BuildRegion, PlanetSeed } from '../types';

export type SynergyEffectId =
  | 'forest-birds'
  | 'orchard-market'
  | 'city-lights'
  | 'research-drone'
  | 'sky-beam'
  | 'rover-patrol';

export interface SynergyRule {
  id: SynergyEffectId;
  first: BuildItemId;
  second: BuildItemId;
  titleFa: string;
  titleEn: string;
}

export interface ActiveSynergy {
  id: SynergyEffectId;
  first: BuildRegion;
  second: BuildRegion;
  angle: number;
  midpoint: PlanetSeed;
}

export const SYNERGY_MAX_ANGLE = 0.35;

export const SYNERGY_RULES: readonly SynergyRule[] = [
  { id: 'forest-birds', first: 'grove', second: 'wetland', titleFa: 'پرنده‌های بیشه', titleEn: 'Grove Birds' },
  { id: 'orchard-market', first: 'orchard', second: 'settlement', titleFa: 'بازارچهٔ میوه', titleEn: 'Fruit Market' },
  { id: 'city-lights', first: 'solar-grid', second: 'city-district', titleFa: 'چراغ‌های شهر', titleEn: 'City Lights' },
  { id: 'research-drone', first: 'laboratory', second: 'research-campus', titleFa: 'پهپاد پژوهشی', titleEn: 'Research Drone' },
  { id: 'sky-beam', first: 'observatory', second: 'orbital-relay', titleFa: 'پرتو آسمانی', titleEn: 'Sky Beam' },
  { id: 'rover-patrol', first: 'outpost', second: 'rover-base', titleFa: 'گشت مریخ‌نورد', titleEn: 'Rover Patrol' },
] as const;

const angularDistance = (a: PlanetSeed, b: PlanetSeed): number => {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, dot)));
};

const midpoint = (a: PlanetSeed, b: PlanetSeed): PlanetSeed => {
  const x = a[0] + b[0], y = a[1] + b[1], z = a[2] + b[2];
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** Returns at most one active effect per rule, based on the closest valid pair. */
export function findActiveSynergies(builds: readonly BuildRegion[]): ActiveSynergy[] {
  const active: ActiveSynergy[] = [];
  const claimedRegions = new Set<string>();
  for (const rule of SYNERGY_RULES) {
    const firsts = builds.filter((build) => build.itemId === rule.first);
    const seconds = builds.filter((build) => build.itemId === rule.second);
    let best: ActiveSynergy | null = null;
    for (const first of firsts) {
      for (const second of seconds) {
        if (first.id === second.id || claimedRegions.has(first.id) || claimedRegions.has(second.id)) continue;
        const angle = angularDistance(first.position, second.position);
        if (angle > SYNERGY_MAX_ANGLE || angle < 0.14) continue;
        if (!best || angle < best.angle) {
          best = { id: rule.id, first, second, angle, midpoint: midpoint(first.position, second.position) };
        }
      }
    }
    if (best) {
      active.push(best);
      claimedRegions.add(best.first.id);
      claimedRegions.add(best.second.id);
    }
  }
  return active;
}

export function getSynergyForBuild(builds: readonly BuildRegion[], itemId: BuildItemId, position: PlanetSeed): SynergyRule | null {
  const candidate: BuildRegion = {
    id: '__placement-preview__',
    category: 'plants',
    itemId,
    position,
    units: 1,
    radius: 0.045,
    createdAt: '',
    updatedAt: '',
  };
  for (const rule of SYNERGY_RULES) {
    if (itemId !== rule.first && itemId !== rule.second) continue;
    const counterpart = itemId === rule.first ? rule.second : rule.first;
    if (builds.some((build) => build.itemId === counterpart
      && angularDistance(build.position, candidate.position) >= 0.14
      && angularDistance(build.position, candidate.position) <= SYNERGY_MAX_ANGLE)) return rule;
  }
  return null;
}
