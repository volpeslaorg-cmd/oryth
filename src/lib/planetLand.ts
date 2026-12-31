import type { BranchId } from '../types';

/* ============================================================
   محاسبهٔ نقطه‌های خشکی روی سطح سیاره برای سازه‌ها.
   همان تابع نویزی که در شیدر سطح سیاره استفاده می‌شود اینجا
   روی CPU بازسازی شده تا سازه‌ها دقیقاً روی خشکی بنشینند.
   ============================================================ */

export type Vec3 = [number, number, number];

const fract = (v: number) => v - Math.floor(v);

function hash3(x: number, y: number, z: number): number {
  const px = fract(x * 0.3183099 + 0.1) * 17;
  const py = fract(y * 0.3183099 + 0.2) * 17;
  const pz = fract(z * 0.3183099 + 0.3) * 17;
  return fract(px * py * pz * (px + py + pz));
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = l(c000, c100, fx);
  const x10 = l(c010, c110, fx);
  const x01 = l(c001, c101, fx);
  const x11 = l(c011, c111, fx);
  return l(l(x00, x10, fy), l(x01, x11, fy), fz);
}

function fbm4(x: number, y: number, z: number): number {
  let v = 0;
  let a = 0.5;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < 4; i++) {
    v += a * noise3(px, py, pz);
    px = px * 2.03 + 1.7;
    py = py * 2.03 + 9.2;
    pz = pz * 2.03 + 3.3;
    a *= 0.5;
  }
  return v;
}

function fbm3(x: number, y: number, z: number): number {
  let v = 0;
  let a = 0.5;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < 3; i++) {
    v += a * noise3(px, py, pz);
    px = px * 2.07 + 4.1;
    py = py * 2.07 + 1.3;
    pz = pz * 2.07 + 7.7;
    a *= 0.5;
  }
  return v;
}

/** ارتفاع سطح نرمال‌شده برای یک جهت روی کرهٔ واحد */
export function surfaceHeight(x: number, y: number, z: number): number {
  const len = Math.hypot(x, y, z) || 1;
  const px = x / len;
  const py = y / len;
  const pz = z / len;
  const cont = fbm4(px * 2.05 + 1.7, py * 2.05 + 4.2, pz * 2.05 + 8.1);
  const detail = fbm3(px * 5.2 + 7.0, py * 5.2 + 2.0, pz * 5.2 + 5.0);
  return cont * 0.84 + detail * 0.16;
}

/** Existing procedural land mask shared by placement validation and the planet's structure layout. */
export function isLandPosition(position: Vec3): boolean {
  // ORYTH planets are intentionally dry, solid rocky worlds: the whole visible
  // sphere is land. Reject only invalid/zero vectors so placement validation
  // matches the rendered surface instead of an unrelated synthetic coastline.
  const len = Math.hypot(position[0], position[1], position[2]);
  return Number.isFinite(len) && len >= 0.001;
}

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function angleBetween(a: Vec3, b: Vec3): number {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, d)));
}

/** نقطه‌های خشکی روی کره به ترتیب پیمایش مارپیچی */
export function landPoints(count: number): Vec3[] {
  const out: Vec3[] = [];
  const total = 9000;
  for (let i = 0; i < total && out.length < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / total;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963229728653;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const point: Vec3 = [x, y, z];
    if (isLandPosition(point)) out.push(point);
  }
  return out;
}

const ANCHORS: Record<BranchId, Vec3> = {
  nature: normalize([0.55, 0.16, 0.6]),
  science: normalize([-0.6, 0.02, 0.5]),
  infrastructure: normalize([0.1, 0.22, -0.75]),
  exploration: normalize([-0.35, -0.3, -0.55]),
};

const PER_LEVEL: Record<BranchId, number> = {
  nature: 3,
  science: 2,
  infrastructure: 3,
  exploration: 2,
};

export interface StructureSpot {
  branch: BranchId;
  level: number;
  dir: Vec3;
}

/** نقطهٔ سازه‌ها برای هر شاخه بر اساس سطح توسعهٔ واقعی */
export function structureSpots(dev: Record<BranchId, number>): { spots: StructureSpot[]; anchorDirs: Partial<Record<BranchId, Vec3>> } {
  const land = landPoints(520);
  const used = new Set<number>();
  const spots: StructureSpot[] = [];
  const anchorDirs: Partial<Record<BranchId, Vec3>> = {};
  (Object.keys(ANCHORS) as BranchId[]).forEach((branch) => {
    const lv = Math.max(0, Math.min(8, Math.round(dev[branch] ?? 0)));
    if (lv <= 0) return;
    const anchor = ANCHORS[branch];
    const ranked = land
      .map((p, idx) => ({ p, idx, a: angleBetween(p, anchor) }))
      .filter((x) => !used.has(x.idx))
      .sort((a, b) => a.a - b.a);
    const need = Math.min(lv * PER_LEVEL[branch], ranked.length);
    for (let i = 0; i < need; i++) {
      const item = ranked[i];
      used.add(item.idx);
      const level = Math.min(lv, Math.floor(i / PER_LEVEL[branch]) + 1);
      spots.push({ branch, level, dir: item.p });
      if (i === 0) anchorDirs[branch] = item.p;
    }
  });
  return { spots, anchorDirs };
}
