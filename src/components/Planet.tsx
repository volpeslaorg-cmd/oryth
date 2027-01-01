import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BranchId, BuildRegion, PlanetSeed, PlanetSettler, PlanetStarTree, SettlerGroupId } from '../types';
import { findActiveSynergies } from '../lib/synergies';
import { isPerformanceDiagnosticsEnabled, recordPlanetFrame, recordPlanetInteraction, recordPlanetScene } from '../lib/performanceDiagnostics';
import { isLandPosition, structureSpots, type Vec3 } from '../lib/planetLand';

interface PlanetProps {
  /** پیشرفت کلی سیاره از ۰ تا ۱ (روی رنگ، درخشش، ابر، شفق و چراغ‌های شب اثر می‌گذارد). */
  evolution: number;
  /** خانه: کوچک با چرخش و بزرگ‌نمایی لمسی؛ کاوش: بزرگ با کنترل چرخش. */
  variant?: 'home' | 'explorer';
  /** Keep the home WebGL scene mounted only while its tab is active. */
  active?: boolean;
  /** کیفیت سه‌بعدی: خودکار، بالا یا کم (برای گوشی‌های ضعیف‌تر) */
  quality?: 'auto' | 'high' | 'low';
  /** حالت کم، حرکت را آرام‌تر می‌کند */
  motion?: 'full' | 'reduced';
  /** سطح توسعهٔ شاخه‌ها برای نمایش سازه‌ها روی سطح سیاره */
  dev?: Record<BranchId, number>;
  /** User-placed regions displayed on the same personal planet. */
  builds?: BuildRegion[];
  settlers?: Partial<Record<SettlerGroupId, PlanetSettler>>;
  starTree?: PlanetStarTree;
  discoveryKey?: string;
  /** Stable seed stored with the user's planet and cloud backup. */
  seed?: PlanetSeed;
  /** Enable tap-to-place on the planet surface. */
  placementEnabled?: boolean;
  /** Temporary marker shown before the player confirms a build. */
  previewPosition?: PlanetSeed | null;
  onPlaceBuild?: (position: PlanetSeed) => void;
  onPickBuild?: (regionId: string) => void;
  /** شاخه‌ای که سیاره باید به سمت سازه‌هایش بچرخد */
  focusBranch?: BranchId | null;
  /** وقتی کاربر روی یک سازه در حالت کاوش بزند */
  onPickBranch?: (branch: BranchId) => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const EMPTY_BUILDS: BuildRegion[] = [];
const forestModelLoader = new GLTFLoader();
const forestModelCache = new Map<string, Promise<THREE.Group>>();
function loadForestModel(url: string): Promise<THREE.Group> {
  const cached = forestModelCache.get(url);
  if (cached) return cached;
  const pending = forestModelLoader.loadAsync(url).then((gltf) => gltf.scene).catch((error) => {
    forestModelCache.delete(url);
    throw error;
  });
  forestModelCache.set(url, pending);
  return pending;
}

function getPlanetSeed(): [number, number, number] {
  const key = 'oryth-planet-seed-v1';
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved) as number[];
      if (Array.isArray(parsed) && parsed.length === 3 && parsed.every(Number.isFinite)) return [parsed[0], parsed[1], parsed[2]];
    }
    const seed: [number, number, number] = [Math.random() * 31, Math.random() * 31, Math.random() * 31];
    localStorage.setItem(key, JSON.stringify(seed));
    return seed;
  } catch {
    return [Math.random() * 31, Math.random() * 31, Math.random() * 31];
  }
}

/* ============================================================
   شیدرهای سیاره
   ============================================================ */

const NOISE_GLSL = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}

float fbm4(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.3);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.07 + vec3(4.1, 1.3, 7.7);
    a *= 0.5;
  }
  return v;
}

float fbm2(vec3 p) {
  return 0.6 * noise(p) + 0.3 * noise(p * 2.1 + vec3(3.1, 1.7, 5.3));
}

float ridgedFbm(vec3 p) {
  float sum = 0.0;
  float amplitude = 0.55;
  for (int i = 0; i < 4; i++) {
    float n = noise(p);
    sum += (1.0 - abs(n * 2.0 - 1.0)) * amplitude;
    p = p * 2.08 + vec3(2.7, 6.1, 3.9);
    amplitude *= 0.48;
  }
  return sum;
}

`;

const PLANET_VERTEX = /* glsl */ `
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vObj = normalize(position);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SURFACE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
uniform vec3 uSeed;
uniform float uPlanetStyle;
uniform float uDetail;
uniform float uTextureResolution;
uniform sampler2D uSurfaceTexture;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 p = normalize(vObj);

  // Every account seed reshapes the planet's continents and geological layers.
  vec3 seedOffset = uSeed * 0.37;
  // The seeded terrain fields are baked once into a seam-safe 2048×1024 map.
  // Remaining fine relief stays procedural and is filtered by screen-space derivatives.
  vec2 surfaceUv = vec2(atan(p.z, p.x) / 6.28318530718 + 0.5, asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5);
  vec4 terrainSample = texture2D(uSurfaceTexture, surfaceUv);
  float cont = terrainSample.r;
  float detail = terrainSample.g;
  float micro = terrainSample.b;
  float grain = terrainSample.a;
  float fracture = 0.5;
  float microFine = 0.5;
  float microUltra = 0.5;
  float microPores = 0.5;
  float ridges = 0.5;
  float craterDistance = 1.0;
  if (uDetail > 0.5) {
    // Multi-scale strata, fine regolith, crystalline grains and high-frequency pores.
    fracture = fbm2(p * 58.0 + vec3(5.4, 3.2, 8.7) + seedOffset * 5.2);
    microFine = fbm3(p * 168.0 + vec3(8.3, 2.7, 5.1) + seedOffset * 9.3);
    microUltra = fbm2(p * 220.0 + vec3(2.4, 7.1, 4.6) + seedOffset * 13.1);
    microPores = noise(p * min(uTextureResolution * 0.12, 280.0) + vec3(6.2, 1.8, 9.4) + seedOffset * 17.7);
    ridges = ridgedFbm(p * 6.8 + vec3(3.8, 7.4, 1.6) + seedOffset * 2.8);
    // Smooth noise-shaped impact basins avoid the hard cellular blocks that can read as square tiles.
    craterDistance = fbm2(p * 14.0 + vec3(2.6, 5.1, 8.4) + seedOffset * 2.1);
  }

  // Fade detail below the current screen-space pixel footprint to prevent shader aliasing.
  float pixelFootprint = max(length(dFdx(p)), length(dFdy(p)));
  float fineFade = 1.0 - smoothstep(0.62, 1.25, pixelFootprint * 168.0);
  float ultraFade = 1.0 - smoothstep(0.58, 1.18, pixelFootprint * 280.0);
  microFine = mix(0.5, microFine, fineFade);
  microUltra = mix(0.5, microUltra, ultraFade);
  microPores = mix(0.5, microPores, ultraFade);

  // Eroded impact basins and raised rims give the terrain a planetary geology profile.
  float craterBasin = 1.0 - smoothstep(0.22, 0.39, craterDistance);
  float craterRim = exp(-pow((craterDistance - 0.39) * 22.0, 2.0));
  float craterRelief = craterBasin * 0.72 - craterRim * 0.3;

  // Random planets are barren rocky worlds: no oceans, coastlines, ice or native vegetation.
  // Smooth base relief: broad rolling forms and shallow geological grooves only.
  float h = cont * 0.76 + detail * 0.14 + micro * 0.025
    + ridges * 0.018 + craterRelief * 0.032;
  float land = 1.0;
  float elevation = smoothstep(0.58, 0.72, h + (detail - 0.5) * 0.1);
  float strataWave = sin((cont * 18.0 + detail * 5.0) * 6.28318);
  float strata = smoothstep(0.34, 0.74, cont + detail * 0.08 + strataWave * 0.018);
  float mineral = smoothstep(0.32, 0.76, cont * 0.32 + detail * 0.28 + micro * 0.08);
  float style = floor(uPlanetStyle + 0.5);

  // Seed-selected geological palettes: Mars-like rust, Venus-like ochre,
  // volcanic basalt and pale mineral desert. All remain lifeless and dry.
  vec3 mars = mix(vec3(0.19, 0.065, 0.035), vec3(0.57, 0.22, 0.105), strata);
  mars = mix(mars, vec3(0.72, 0.34, 0.17), mineral * 0.38);
  vec3 venus = mix(vec3(0.31, 0.19, 0.085), vec3(0.68, 0.48, 0.23), strata);
  venus = mix(venus, vec3(0.82, 0.63, 0.34), mineral * 0.34);
  vec3 basalt = mix(vec3(0.13, 0.145, 0.15), vec3(0.34, 0.32, 0.29), strata);
  basalt = mix(basalt, vec3(0.47, 0.43, 0.37), mineral * 0.28);
  vec3 mineralDesert = mix(vec3(0.34, 0.27, 0.18), vec3(0.69, 0.57, 0.39), strata);
  mineralDesert = mix(mineralDesert, vec3(0.78, 0.68, 0.49), mineral * 0.3);

  vec3 landCol = mars;
  if (style > 0.5 && style < 1.5) landCol = venus;
  else if (style > 1.5 && style < 2.5) landCol = basalt;
  else if (style > 2.5) landCol = mineralDesert;

  float ridgeContrast = pow(1.0 - abs(detail - 0.5) * 2.0, 3.0);
  float mountain = smoothstep(0.64, 0.79, h + ridgeContrast * 0.028);
  float fractureMask = smoothstep(0.66, 0.84, detail);
  float sediment = smoothstep(0.38, 0.72, cont * 0.55 + detail * 0.45);
  landCol = mix(landCol, landCol * 1.32 + vec3(0.045, 0.026, 0.012), mountain * 0.62);
  landCol = mix(landCol, landCol * vec3(0.78, 0.74, 0.68), fractureMask * 0.09);
  landCol = mix(landCol, landCol * 1.06 + vec3(0.012, 0.009, 0.005), sediment * 0.12);
  landCol = mix(landCol, landCol * vec3(0.48, 0.43, 0.38), craterBasin * 0.32);
  landCol = mix(landCol, landCol * 1.38 + vec3(0.055, 0.034, 0.018), craterRim * 0.3);
  landCol = mix(landCol, landCol * 1.12 + vec3(0.025, 0.018, 0.012), ridgeContrast * 0.16);
  // Continuous, screen-filtered regolith and mineral-grain variation (kept deliberately subtle).
  landCol *= 0.97 + micro * 0.03 + (microFine - 0.5) * 0.11
    + (microUltra - 0.5) * 0.045 + (microPores - 0.5) * 0.018;

  vec3 col = landCol;
  float ice = 0.0;

  // نور خورشید و مرز روشن/تاریک نرم
  vec3 N0 = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSun);
  float ndl = dot(N0, L);
  float day = smoothstep(-0.18, 0.3, ndl);
  float night = 1.0 - day;

  // برجستگی سطح از روی ارتفاع نرم (bump) با مشتق‌های صفحه
  vec3 dpdx = dFdx(vWorldPos);
  vec3 dpdy = dFdy(vWorldPos);
  float hBump = cont * 0.76 + detail * 0.14 + micro * 0.025
    + ridges * 0.018 + craterRelief * 0.032;
  float dhdx = dFdx(hBump);
  float dhdy = dFdy(hBump);
  vec3 R1 = cross(dpdy, N0);
  vec3 R2 = cross(N0, dpdx);
  float det = dot(dpdx, R1);
  vec3 grad = sign(det) * (dhdx * R1 + dhdy * R2);
  float bumpAmt = mix(0.008, 0.036, land) * (1.0 - ice * 0.72);
  vec3 N = normalize(abs(det) * N0 - bumpAmt * grad);
  if (dot(N, V) < 0.05) N = normalize(N + V * 0.4);

  float diff = max(dot(N, L), 0.0);

  vec3 lit = col * (0.07 + diff * 1.35 * (0.35 + 0.65 * day));
  lit += col * vec3(0.025, 0.035, 0.07) * night;
  float mineralGlint = pow(max(dot(reflect(-L, N), V), 0.0), 42.0)
    * mineral * (0.025 + microUltra * 0.055) * day;
  lit += vec3(0.72, 0.57, 0.39) * mineralGlint;

  // بازتاب و برق نور خورشید روی اقیانوس
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, 120.0) * 1.15 + pow(nh, 22.0) * 0.12;
  spec *= (1.0 - land) * (1.0 - ice) * smoothstep(-0.05, 0.25, ndl);
  lit += vec3(0.85, 0.93, 1.0) * spec;

  // بازتاب آسمان روی آب در زاویه‌های کج
  float fres = pow(1.0 - max(dot(N0, V), 0.0), 4.0);
  vec3 atmoCol = mix(vec3(0.22, 0.5, 1.0), vec3(0.35, 0.86, 0.95), uProgress);
  atmoCol = mix(atmoCol, vec3(0.62, 0.55, 1.0), smoothstep(0.72, 1.0, uProgress) * 0.5);
  lit += atmoCol * fres * (1.0 - land) * (0.35 + 0.4 * day) * (0.5 + 0.5 * uProgress);

  // چراغ‌های شهر در سمت شب؛ با پیشرفت سیاره کم‌کم روشن می‌شوند
  float citySeed = noise(p * 15.0) * 0.7 + noise(p * 31.0) * 0.3;
  float cityMask = smoothstep(0.6, 0.7, citySeed) * land * (1.0 - ice);
  float cityRamp = 0.0;
  float flicker = 0.82 + 0.18 * sin(uTime * 1.7 + citySeed * 40.0);
  lit += vec3(1.0, 0.72, 0.36) * cityMask * night * cityRamp * flicker * 1.15;
  lit += vec3(1.0, 0.55, 0.22) * smoothstep(0.72, 0.8, citySeed) * land * night * cityRamp * 0.5;

  // هالهٔ داخلی جو روی لبهٔ سیاره
  float rim = pow(1.0 - max(dot(N0, V), 0.0), 3.4);
  // Keep the barren planet's limb mineral-warm; no blue Earth-like atmospheric rim.\n  lit += vec3(0.42, 0.20, 0.10) * rim * (0.25 + 0.75 * day) * 0.22;

  lit *= mix(0.9, 1.1, uProgress);

  gl_FragColor = vec4(lit, 1.0);
}
`;

const CLOUD_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
uniform vec3 uSeed;
uniform float uDetail;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 p = normalize(vObj);
  vec3 seedOffset = uSeed * 0.37;
  vec3 cp = p * 3.1 + seedOffset + vec3(uTime * 0.008, 0.0, uTime * 0.003);
  vec3 wp = p * 10.5 + seedOffset * 2.3 + vec3(4.2, 1.7, 8.1);
  float cl = uDetail > 0.5 ? fbm3(cp) : noise(cp);
  float wisps = uDetail > 0.5 ? fbm2(wp) : noise(wp);
  float cover = mix(0.48, 0.58, uProgress);
  float mask = smoothstep(0.515, 0.69, cl + (wisps - 0.5) * 0.12) * cover;

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSun);
  float ndl = dot(N, L);
  float day = smoothstep(-0.2, 0.35, ndl);
  float diff = max(ndl, 0.0);

  vec3 cloudCol = mix(vec3(0.5, 0.6, 0.85) * 0.22, vec3(0.97, 0.985, 1.0), day);
  cloudCol *= 0.38 + diff * 1.2;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  cloudCol += vec3(0.7, 0.85, 1.0) * rim * day * 0.35;

  float alpha = mask * (0.35 + 0.65 * day);
  gl_FragColor = vec4(cloudCol, alpha);
}
`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSun);
  float ndv = abs(dot(N, V));
  float fade = smoothstep(0.0, 0.3, ndv) * (1.0 - smoothstep(0.62, 1.0, ndv));
  float sunSide = smoothstep(-0.45, 0.55, dot(N, L));
  vec3 col = mix(vec3(0.12, 0.34, 0.82), vec3(0.34, 0.68, 1.0), uProgress * 0.22);
  float breath = 0.9 + 0.1 * sin(uTime * 0.7);
  float intensity = fade * (0.25 + 0.75 * sunSide) * (0.45 + 0.75 * uProgress) * breath * 0.85;
  gl_FragColor = vec4(col * intensity, 1.0);
}
`;

const AURORA_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 p = normalize(vObj);
  float band = smoothstep(0.5, 0.68, abs(p.y)) * (1.0 - smoothstep(0.86, 0.97, abs(p.y)));
  if (band <= 0.001) discard;

  float n = fbm2(vec3(p.x * 5.0, p.y * 2.2 + uTime * 0.1, p.z * 5.0) + vec3(0.0, 0.0, uTime * 0.05));
  float ribbon = smoothstep(0.42, 0.72, n);
  float curtain = 0.55 + 0.45 * sin(p.x * 26.0 + p.z * 22.0 + uTime * 0.8 + n * 6.0);

  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSun);
  float night = smoothstep(0.2, -0.25, dot(N, L));
  float strength = smoothstep(0.5, 0.95, uProgress);
  float pulse = 0.75 + 0.25 * sin(uTime * 0.6 + p.y * 4.0);

  vec3 col = mix(vec3(0.25, 1.0, 0.62), vec3(0.35, 0.85, 1.0), n);
  col = mix(col, vec3(0.7, 0.5, 1.0), smoothstep(0.6, 0.9, n) * 0.5);

  float a = band * ribbon * curtain * night * strength * pulse * 0.85;
  gl_FragColor = vec4(col * a, 1.0);
}
`;

const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
uniform float uScale;
uniform float uDrift;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 pos = position;
  if (uDrift > 0.0) {
    pos += uDrift * vec3(
      sin(uTime * 0.22 + aPhase * 3.1),
      cos(uTime * 0.18 + aPhase * 5.3),
      sin(uTime * 0.15 + aPhase * 7.7)
    ) * 0.14;
  }
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.5 + aPhase) + aPhase * 12.0);
  vAlpha = twinkle;
  vColor = aColor;
  gl_PointSize = aSize * uPixelRatio * uScale / max(-mv.z, 0.8);
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float a = smoothstep(0.5, 0.0, d);
  a = a * a;
  gl_FragColor = vec4(vColor, a * vAlpha);
}
`;

/* ============================================================
   بافت‌های کمکی
   ============================================================ */


function surfaceHash3(x: number, y: number, z: number): number {
  const fract = (v: number) => v - Math.floor(v);
  const px = fract(x * 0.3183099 + 0.1) * 17;
  const py = fract(y * 0.3183099 + 0.2) * 17;
  const pz = fract(z * 0.3183099 + 0.3) * 17;
  return fract(px * py * pz * (px + py + pz));
}

function surfaceNoise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const h = (dx: number, dy: number, dz: number) => surfaceHash3(ix + dx, iy + dy, iz + dz);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const x00 = mix(h(0,0,0), h(1,0,0), fx);
  const x10 = mix(h(0,1,0), h(1,1,0), fx);
  const x01 = mix(h(0,0,1), h(1,0,1), fx);
  const x11 = mix(h(0,1,1), h(1,1,1), fx);
  return mix(mix(x00, x10, fy), mix(x01, x11, fy), fz);
}

function surfaceFbm(x: number, y: number, z: number, octaves: number, scale: number, offset: [number, number, number]): number {
  let value = 0;
  let amplitude = 0.5;
  let px = x, py = y, pz = z;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * surfaceNoise3(px, py, pz);
    px = px * scale + offset[0];
    py = py * scale + offset[1];
    pz = pz * scale + offset[2];
    amplitude *= 0.5;
  }
  return value;
}

/**
 * Bake the existing seeded 3D terrain fields into an equirectangular
 * 2048×1024 data texture with a device-aware source resolution. Phones use
 * a 1024×512 bake (512×256 on low-power hardware); desktop uses full resolution.
 * Mipmaps and capped mobile anisotropy keep the final texture sharp at distance
 * without forcing the full CPU bake on lower-powered devices.
 */
async function makeSurfaceTexture(
  seed: [number, number, number],
  anisotropy: number,
  mobileDevice: boolean,
  lowPower: boolean,
): Promise<THREE.CanvasTexture> {
  const textureWidth = 2048;
  const textureHeight = 1024;
  // Keep the full 2048×1024 GPU texture and mip chain. Bake at 1024×512 on
  // phones (512×256 on low-power devices) to avoid a long synchronous startup
  // stall; desktop devices bake the complete source resolution.
  const bakeScale = lowPower ? 0.25 : mobileDevice ? 0.5 : 1;
  const bakeWidth = Math.round(textureWidth * bakeScale);
  const bakeHeight = Math.round(textureHeight * bakeScale);
  const baked = document.createElement('canvas');
  baked.width = bakeWidth;
  baked.height = bakeHeight;
  const bakedContext = baked.getContext('2d', { willReadFrequently: false });
  if (!bakedContext) throw new Error('Unable to create the planet surface texture.');
  const image = bakedContext.createImageData(bakeWidth, bakeHeight);
  const seedX = seed[0] * 0.37;
  const seedY = seed[1] * 0.37;
  const seedZ = seed[2] * 0.37;
  for (let y = 0; y < bakeHeight; y++) {
    // Yield periodically so the first planet frame and touch input are not blocked
    // by the CPU terrain bake on mobile devices.
    if (y > 0 && y % 4 === 0) await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    const latitude = Math.PI * (0.5 - y / (bakeHeight - 1));
    const cosLat = Math.cos(latitude);
    const py = Math.sin(latitude);
    for (let x = 0; x < bakeWidth; x++) {
      const longitude = ((x / (bakeWidth - 1)) - 0.5) * Math.PI * 2;
      const px = cosLat * Math.cos(longitude);
      const pz = cosLat * Math.sin(longitude);
      const cont = surfaceFbm(
        px * 2.35 + 1.7 + seedX, py * 2.35 + 4.2 + seedY, pz * 2.35 + 8.1 + seedZ,
        4, 2.03, [1.7, 9.2, 3.3],
      );
      const detail = surfaceFbm(
        px * 7.4 + 7.0 + seedX * 1.9, py * 7.4 + 2.0 + seedY * 1.9, pz * 7.4 + 5.0 + seedZ * 1.9,
        3, 2.07, [4.1, 1.3, 7.7],
      );
      const micro = surfaceFbm(
        px * 27 + 3 + seedX * 3.7, py * 27 + 8 + seedY * 3.7, pz * 27 + 2 + seedZ * 3.7,
        3, 2.07, [4.1, 1.3, 7.7],
      );
      const grain = 0.6 * surfaceNoise3(
        px * 112 + 4.1 + seedX * 7.1, py * 112 + 2.8 + seedY * 7.1, pz * 112 + 6.3 + seedZ * 7.1,
      ) + 0.3 * surfaceNoise3(
        (px * 112 + 4.1 + seedX * 7.1) * 2.1 + 3.1,
        (py * 112 + 2.8 + seedY * 7.1) * 2.1 + 1.7,
        (pz * 112 + 6.3 + seedZ * 7.1) * 2.1 + 5.3,
      );
      const index = (y * bakeWidth + x) * 4;
      image.data[index] = Math.round(Math.max(0, Math.min(1, cont)) * 255);
      image.data[index + 1] = Math.round(Math.max(0, Math.min(1, detail)) * 255);
      image.data[index + 2] = Math.round(Math.max(0, Math.min(1, micro)) * 255);
      image.data[index + 3] = Math.round(Math.max(0, Math.min(1, grain)) * 255);
    }
  }
  bakedContext.putImageData(image, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = textureWidth;
  canvas.height = textureHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to prepare the planet surface texture.');
  if (bakeWidth === textureWidth && bakeHeight === textureHeight) {
    context.putImageData(image, 0, 0);
  } else {
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(baked, 0, 0, textureWidth, textureHeight);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, Math.min(mobileDevice ? 4 : 8, anisotropy));
  texture.needsUpdate = true;
  return texture;
}

function makeRadialTexture(stops: [number, string][]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [pos, color] of stops) g.addColorStop(pos, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeGlowTexture(): THREE.CanvasTexture {
  return makeRadialTexture([
    [0, 'rgba(255,255,255,0.95)'],
    [0.3, 'rgba(255,255,255,0.5)'],
    [0.62, 'rgba(255,255,255,0.13)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
}

/** دنبالهٔ شهاب: سر روشن در راست و دمی که کم‌کم محو می‌شود. */
function makeMeteorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(140, 190, 255, 0)');
    g.addColorStop(0.55, 'rgba(170, 210, 255, 0.35)');
    g.addColorStop(0.86, 'rgba(235, 245, 255, 0.95)');
    g.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(128, 16, 128, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const head = ctx.createRadialGradient(244, 16, 0, 244, 16, 22);
    head.addColorStop(0, 'rgba(255,255,255,1)');
    head.addColorStop(0.35, 'rgba(190,225,255,0.75)');
    head.addColorStop(1, 'rgba(140,190,255,0)');
    ctx.fillStyle = head;
    ctx.fillRect(210, 0, 46, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/* ============================================================
   کامپوننت سیاره
   ============================================================ */


function estimateSceneResourceBytes(scene: THREE.Scene): number {
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>();
  const visited = new WeakSet<object>();
  const collectTextures = (value: unknown, depth = 0): void => {
    if (value instanceof THREE.Texture) { textures.add(value); return; }
    if (!value || typeof value !== 'object' || depth > 3) return;
    const object = value as Record<string, unknown>;
    if (visited.has(object)) return;
    visited.add(object);
    Object.values(object).forEach((nested) => collectTextures(nested, depth + 1));
  };
  let bytes = 0;
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !geometries.has(mesh.geometry)) {
      geometries.add(mesh.geometry);
      Object.values(mesh.geometry.attributes).forEach((attribute) => {
        bytes += attribute instanceof THREE.InterleavedBufferAttribute
          ? attribute.data.array.byteLength
          : attribute.array.byteLength;
      });
      if (mesh.geometry.index) bytes += mesh.geometry.index.array.byteLength;
    }
    const instanced = object as THREE.InstancedMesh;
    if (instanced.isInstancedMesh) {
      bytes += instanced.instanceMatrix.array.byteLength;
      if (instanced.instanceColor) bytes += instanced.instanceColor.array.byteLength;
    }
    if (mesh.isMesh && mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => collectTextures(material));
    }
  });
  for (const texture of textures) {
    const image = texture.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; data?: ArrayBufferView } | undefined;
    if (image?.data && ArrayBuffer.isView(image.data)) {
      bytes += image.data.byteLength;
      continue;
    }
    const width = image?.width ?? image?.videoWidth ?? image?.naturalWidth ?? 0;
    const height = image?.height ?? image?.videoHeight ?? image?.naturalHeight ?? 0;
    if (width > 0 && height > 0) bytes += Math.ceil(width * height * 4 * (texture.generateMipmaps ? 4 / 3 : 1));
  }
  return bytes;
}
export default function Planet({
  evolution,
  variant = 'home',
  quality = 'auto',
  motion: motionPref = 'full',
  dev,
  builds = EMPTY_BUILDS,
  settlers,
  starTree,
  discoveryKey,
  seed,
  placementEnabled = false,
  previewPosition = null,
  onPlaceBuild,
  onPickBuild,
  focusBranch = null,
  onPickBranch,
}: PlanetProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const motionScaleRef = useRef(motionPref === 'reduced' ? 0.3 : 1);
  const seedRef = useRef<[number, number, number]>(seed ?? getPlanetSeed());
  const evoRef = useRef(clamp01(evolution));
  const focusRef = useRef<BranchId | null>(focusBranch);
  const pickRef = useRef(onPickBranch);
  const placeRef = useRef(onPlaceBuild);
  const placementRef = useRef(placementEnabled);
  const previewRef = useRef<PlanetSeed | null>(previewPosition);
  const previewValidRef = useRef(previewPosition ? isLandPosition(previewPosition) : false);
  const buildsRef = useRef(builds);
  const settlersRef = useRef(settlers);
  const starTreeRef = useRef(starTree);
  const discoveryKeyRef = useRef(discoveryKey);
  const buildsUpdateRef = useRef<(() => void) | null>(null);
  const devRef = useRef(dev);
  const structureUpdateRef = useRef<(() => void) | null>(null);
  const pickBuildRef = useRef(onPickBuild);
  const rendererRetryCount = useRef(0);
  const [retryTick, setRetryTick] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    evoRef.current = clamp01(evolution);
  }, [evolution]);

  useEffect(() => {
    const media = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    const updateMotionScale = () => {
      motionScaleRef.current = motionPref === 'reduced' || media?.matches ? 0.3 : 1;
    };
    updateMotionScale();
    media?.addEventListener?.('change', updateMotionScale);
    return () => media?.removeEventListener?.('change', updateMotionScale);
  }, [motionPref]);

  useEffect(() => {
    focusRef.current = focusBranch;
  }, [focusBranch]);

  useEffect(() => {
    pickRef.current = onPickBranch;
  }, [onPickBranch]);

  useEffect(() => {
    pickBuildRef.current = onPickBuild;
  }, [onPickBuild]);

  useEffect(() => {
    placeRef.current = onPlaceBuild;
    placementRef.current = placementEnabled;
  }, [onPlaceBuild, placementEnabled]);

  useEffect(() => {
    previewRef.current = previewPosition;
    previewValidRef.current = previewPosition ? isLandPosition(previewPosition) : false;
  }, [previewPosition]);

  useEffect(() => {
    if (seed) seedRef.current = seed;
  }, [seed]);

  useEffect(() => {
    discoveryKeyRef.current = discoveryKey;
  }, [discoveryKey]);

  const seedKey = seed ? seed.join('-') : '';
  const devKey = dev ? `${dev.nature}-${dev.science}-${dev.infrastructure}-${dev.exploration}` : '';

  useEffect(() => {
    devRef.current = dev;
    structureUpdateRef.current?.();
  }, [devKey]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const sceneBuildStartedAt = performance.now();

    const nav = typeof navigator !== 'undefined' ? navigator as Navigator & { deviceMemory?: number } : undefined;
    const mobileDevice = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 760px)').matches;
    const autoLowPower = (nav?.hardwareConcurrency ?? 4) <= 4 || (nav?.deviceMemory ?? 4) <= 2;
    const lowPower = quality === 'low' || (quality === 'auto' && autoLowPower);

    setFailed(false);
    let retryTimer: number | null = null;
    const scheduleRendererRetry = () => {
      if (rendererRetryCount.current >= 2) return;
      const attempt = ++rendererRetryCount.current;
      retryTimer = window.setTimeout(() => setRetryTick((value) => value + 1), 650 * attempt);
    };
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !lowPower,
        alpha: true,
        powerPreference: lowPower ? 'low-power' : 'high-performance',
      });
    } catch {
      setFailed(true);
      scheduleRendererRetry();
      return () => {
        if (retryTimer !== null) window.clearTimeout(retryTimer);
      };
    }

    // No real-time shadow maps are used in this mobile scene; keep them explicitly disabled.
    renderer.shadowMap.enabled = false;
    renderer.debug.onShaderError = () => {
      setFailed(true);
      scheduleRendererRetry();
    };
    const canvas = renderer.domElement;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
      scheduleRendererRetry();
    };
    const onContextRestored = () => {
      setFailed(false);
      setRetryTick((value) => value + 1);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    canvas.className = 'planet-canvas';
    canvas.style.touchAction = variant === 'explorer' ? 'none' : 'pan-y';
    canvas.style.pointerEvents = variant === 'home' ? 'none' : 'auto';
    host.appendChild(canvas);

    // Only the visible globe captures gestures. The surrounding hero remains native-scrollable.
    const rotateHitArea = variant === 'home' ? document.createElement('div') : null;
    if (rotateHitArea) {
      rotateHitArea.className = 'planet-rotate-hit-area';
      rotateHitArea.setAttribute('aria-hidden', 'true');
      Object.assign(rotateHitArea.style, {
        position: 'absolute', left: '50%', top: '50%', width: '58%', aspectRatio: '1',
        transform: 'translate(-50%, -50%)', borderRadius: '50%', zIndex: '2',
        touchAction: 'none', background: 'transparent', cursor: 'grab',
      });
      host.appendChild(rotateHitArea);
    }
    renderer.setClearColor(0x000000, 0);
    const maxPixelRatio = mobileDevice
      ? (lowPower ? 1.25 : quality === 'high' ? 1.85 : 1.6)
      : lowPower ? 1.25 : quality === 'high' ? 2 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
    camera.position.set(0, 0.1, variant === 'explorer' ? 3.25 : 5.4);

    const sun = new THREE.Vector3(-0.62, 0.42, 0.85).normalize();
    const uTime = { value: 0 };
    const grassWindTime = { value: 0 };
    const uProgress = { value: clamp01(evoRef.current) };
    const uSun = { value: sun };
    const uSeed = { value: new THREE.Vector3(...seedRef.current) };

    /* ---------- پس‌زمینهٔ کیهانی: سحابی‌ها و ستاره‌ها ---------- */

    const nebulaTexA = makeRadialTexture([
      [0, 'rgba(56, 98, 255, 0.55)'],
      [0.4, 'rgba(40, 70, 210, 0.22)'],
      [1, 'rgba(20, 40, 160, 0)'],
    ]);
    const nebulaTexB = makeRadialTexture([
      [0, 'rgba(120, 70, 220, 0.42)'],
      [0.45, 'rgba(80, 40, 170, 0.16)'],
      [1, 'rgba(50, 20, 120, 0)'],
    ]);
    const nebulaTexC = makeRadialTexture([
      [0, 'rgba(20, 150, 170, 0.36)'],
      [0.5, 'rgba(15, 90, 140, 0.13)'],
      [1, 'rgba(10, 50, 100, 0)'],
    ]);
    const nebulaDefs: { tex: THREE.CanvasTexture; pos: [number, number, number]; scale: number; opacity: number }[] = [
      { tex: nebulaTexA, pos: [-5, 3, -24], scale: 11, opacity: 0.5 },
      { tex: nebulaTexB, pos: [6, -3, -26], scale: 12, opacity: 0.42 },
      { tex: nebulaTexC, pos: [1, 5, -28], scale: 10, opacity: 0.36 },
    ];
    const nebulaMats: THREE.SpriteMaterial[] = [];
    for (const n of nebulaDefs) {
      const mat = new THREE.SpriteMaterial({
        map: n.tex,
        transparent: true,
        opacity: n.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(...n.pos);
      sprite.scale.setScalar(n.scale);
      scene.add(sprite);
      nebulaMats.push(mat);
    }

    const STAR_COUNT = lowPower ? (variant === 'explorer' ? 150 : 110) : variant === 'explorer' ? 420 : 280;
    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);
    const palette = [
      new THREE.Color('#cfe2ff'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#9bb8ff'),
      new THREE.Color('#ffd9b0'),
      new THREE.Color('#b7a6ff'),
    ];
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 16 + Math.pow(Math.random(), 0.6) * 22;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 0.9 + Math.random() * 2.4;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uPixelRatio: { value: 1 }, uScale: { value: 20 }, uDrift: { value: 0 } },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // غبار ریز فضایی که آرام در فضا شنا می‌کند
    const DUST_COUNT = lowPower ? 24 : 72;
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustCol = new Float32Array(DUST_COUNT * 3);
    const dustSize = new Float32Array(DUST_COUNT);
    const dustPhase = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 1.5 + Math.pow(Math.random(), 0.8) * 1.7;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      dustPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dustPos[i * 3 + 1] = r * Math.cos(phi) * 0.85;
      dustPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[Math.floor(Math.random() * 3)];
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
      dustSize[i] = 0.5 + Math.random() * 1.1;
      dustPhase[i] = Math.random() * Math.PI * 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));
    const dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime,
        uPixelRatio: starMat.uniforms.uPixelRatio,
        uScale: { value: 7 },
        uDrift: { value: 1 },
      },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    /* ---------- شهاب ---------- */

    const meteorTex = makeMeteorTexture();
    const meteorMat = new THREE.SpriteMaterial({
      map: meteorTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const meteor = new THREE.Sprite(meteorMat);
    meteor.scale.set(2.2, 0.14, 1);
    meteor.position.set(0, 0, -9);
    scene.add(meteor);
    const meteorState = {
      active: false,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      t0: 0,
      dur: 1,
      nextAt: 4 + Math.random() * 5,
    };

    /* ---------- سیاره ---------- */

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = 0.18;
    scene.add(tiltGroup);

    const world = new THREE.Group();
    tiltGroup.add(world);
    const previewMarkerGeometry = new THREE.SphereGeometry(0.018, 18, 12);
    const previewMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0x35df8b, transparent: true, opacity: 0.96, depthTest: true });
    const previewMarker = new THREE.Mesh(previewMarkerGeometry, previewMarkerMaterial);
    previewMarker.visible = false;
    previewMarker.renderOrder = 8;
    world.add(previewMarker);
    const placementGuideGeometry = new THREE.RingGeometry(0.024, 0.030, lowPower ? 32 : 48);
    const placementGuideMaterial = new THREE.MeshBasicMaterial({ color: 0x35df8b, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false });
    const placementGuide = new THREE.Mesh(placementGuideGeometry, placementGuideMaterial);
    placementGuide.visible = false;
    placementGuide.renderOrder = 9;
    world.add(placementGuide);

    // هالهٔ نرم پشت سیاره (بدون حلقه یا خط رنگی)
    const glowTex = makeGlowTexture();
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x3d7cff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(3.3);
    glow.position.set(0, 0, -0.4);
    tiltGroup.add(glow);

    const segW = mobileDevice
      ? (lowPower ? (variant === 'explorer' ? 112 : 96) : quality === 'high' ? (variant === 'explorer' ? 320 : 256) : (variant === 'explorer' ? 240 : 192))
      : lowPower ? (variant === 'explorer' ? 128 : 112) : variant === 'explorer' ? 448 : 352;
    const segH = mobileDevice
      ? (lowPower ? (variant === 'explorer' ? 80 : 72) : quality === 'high' ? (variant === 'explorer' ? 240 : 192) : (variant === 'explorer' ? 180 : 144))
      : lowPower ? (variant === 'explorer' ? 88 : 80) : variant === 'explorer' ? 336 : 264;

    // Each saved planet seed selects one dry, lifeless geological appearance.
    const planetStyle = Math.abs(Math.floor(seedRef.current[0] * 13 + seedRef.current[1] * 7 + seedRef.current[2] * 3)) % 4;

    // Start with a neutral 1px texture so the planet can render immediately.
    // The detailed seeded surface is baked in short tasks and swapped in when ready.
    let surfaceTexture: THREE.Texture = new THREE.DataTexture(
      new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat,
    );
    surfaceTexture.needsUpdate = true;
    const surfaceGeo = new THREE.SphereGeometry(1, segW, segH);
    const surfaceMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun, uSeed, uSurfaceTexture: { value: surfaceTexture }, uPlanetStyle: { value: planetStyle }, uDetail: { value: quality === 'low' ? 0 : 1 }, uTextureResolution: { value: lowPower ? 2048 : 2560 } },
      vertexShader: PLANET_VERTEX,
      fragmentShader: SURFACE_FRAGMENT,
    });
    let effectDisposed = false;
    void makeSurfaceTexture(
      seedRef.current,
      renderer.capabilities.getMaxAnisotropy(),
      mobileDevice,
      lowPower,
    ).then((bakedTexture) => {
      if (effectDisposed) {
        bakedTexture.dispose();
        return;
      }
      surfaceMat.uniforms.uSurfaceTexture.value = bakedTexture;
      surfaceTexture.dispose();
      surfaceTexture = bakedTexture;
    }).catch(() => {
      // Keep the neutral fallback texture if a device cannot complete the bake.
    });
    const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
    world.add(surface);

    // لایهٔ ابر جدا و متحرک
    const cloudGeo = new THREE.SphereGeometry(1.014, segW, segH);
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun, uSeed, uDetail: { value: lowPower ? 0 : 1 } },
      vertexShader: PLANET_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const clouds = new THREE.Mesh(cloudGeo, cloudMat);
    clouds.renderOrder = 1;
    clouds.visible = false; // Dry random planets have no cloud or water layer.
    world.add(clouds);

    // شفق قطبی (فقط در پیشرفت‌های بالا دیده می‌شود)
    const auroraGeo = new THREE.SphereGeometry(1.03, 64, 48);
    const auroraMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun },
      vertexShader: PLANET_VERTEX,
      fragmentShader: AURORA_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const aurora = new THREE.Mesh(auroraGeo, auroraMat);
    aurora.visible = false;
    aurora.renderOrder = 2;
    world.add(aurora);

    // پوستهٔ نازک جو با درخشش لبه
    const atmoGeo = new THREE.SphereGeometry(1.06, 64, 48);
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun },
      vertexShader: PLANET_VERTEX,
      fragmentShader: ATMOSPHERE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    const atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
    atmosphere.renderOrder = 3;
    atmosphere.visible = false; // No Earth-like blue atmosphere on barren random planets.
    scene.add(atmosphere);

    /* ---------- سازه‌های توسعه روی سطح سیاره ---------- */

    // Always light the planet scene: placed builds are visible even when the development overlay is absent.
    const buildAmbient = new THREE.AmbientLight(0xb7c7d8, 1.65);
    const buildKeyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    buildKeyLight.position.copy(sun).multiplyScalar(5);
    scene.add(buildAmbient, buildKeyLight);

    const structureMeshes: THREE.Mesh[] = [];
    const structureDisposables: { dispose(): void }[] = [];
    let branchDirs: Partial<Record<BranchId, THREE.Vector3>> = {};
    const structureRoot = new THREE.Group();
    world.add(structureRoot);
    const renderStructures = () => {
      structureRoot.clear();
      structureMeshes.length = 0;
      structureDisposables.splice(0).forEach((resource) => resource.dispose());
      branchDirs = {};
      const currentDev = devRef.current;
      if (currentDev) {
      const { spots, anchorDirs } = structureSpots(currentDev);
      for (const [bid, dir] of Object.entries(anchorDirs) as [BranchId, Vec3][]) {
        branchDirs[bid] = new THREE.Vector3(dir[0], dir[1], dir[2]);
      }
      const mat = (color: number, emissive = 0, emissiveIntensity = 0) =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, emissive, emissiveIntensity });
      const mats: Record<string, THREE.Material> = {
        nature: mat(0x2f9d5b, 0x0d3a1e, 0.4),
        science: mat(0x4aa3e8, 0x12436b, 0.7),
        infrastructure: mat(0xd99a4a, 0x6b3c0c, 0.5),
        exploration: mat(0xa985f0, 0x3d2a6b, 0.7),
        trunk: mat(0x6b4a2e),
        glow: mat(0xffe8a8, 0xffd27a, 1.4),
      };
      structureDisposables.push(...Object.values(mats));
      const geos: Record<string, THREE.BufferGeometry> = {
        trunk: new THREE.CylinderGeometry(0.003, 0.004, 0.024, 6),
        cone: new THREE.ConeGeometry(0.012, 0.028, 7),
        dome: new THREE.SphereGeometry(0.018, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        box: new THREE.BoxGeometry(0.018, 1, 0.018),
        mast: new THREE.CylinderGeometry(0.002, 0.003, 0.028, 5),
        dish: new THREE.ConeGeometry(0.016, 0.014, 10, 1, true),
        sphere: new THREE.SphereGeometry(0.006, 8, 6),
      };
      structureDisposables.push(...Object.values(geos));
      const up = new THREE.Vector3(0, 1, 0);
      for (const spot of spots) {
        const dir = new THREE.Vector3(spot.dir[0], spot.dir[1], spot.dir[2]).normalize();
        const group = new THREE.Group();
        if (spot.branch === 'nature') {
          const trunk = new THREE.Mesh(geos.trunk, mats.trunk);
          trunk.position.y = 0.012;
          const leaves = new THREE.Mesh(geos.cone, mats.nature);
          leaves.position.y = 0.034;
          group.add(trunk, leaves);
          group.scale.setScalar(1 + spot.level * 0.06);
        } else if (spot.branch === 'science') {
          const dome = new THREE.Mesh(geos.dome, mats.science);
          const mast = new THREE.Mesh(geos.mast, mats.science);
          mast.position.y = 0.014;
          group.add(dome, mast);
          if (spot.level >= 3) {
            const orb = new THREE.Mesh(geos.sphere, mats.glow);
            orb.position.y = 0.03;
            group.add(orb);
          }
          group.scale.setScalar(1 + spot.level * 0.025);
        } else if (spot.branch === 'infrastructure') {
          const body = new THREE.Mesh(geos.box, mats.infrastructure);
          const h = 0.022 + spot.level * 0.007;
          body.scale.y = h;
          body.position.y = h / 2;
          const cap = new THREE.Mesh(geos.sphere, mats.glow);
          cap.position.y = h + 0.004;
          group.add(body, cap);
          group.scale.setScalar(1 + spot.level * 0.03);
        } else {
          const mast = new THREE.Mesh(geos.mast, mats.exploration);
          mast.position.y = 0.038;
          const dish = new THREE.Mesh(geos.dish, mats.exploration);
          dish.position.y = 0.03;
          dish.rotation.x = Math.PI + 0.55;
          group.add(mast, dish);
          group.scale.setScalar(1 + spot.level * 0.08);
        }
        group.position.copy(dir);
        group.quaternion.setFromUnitVectors(up, dir);
        group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.userData.branch = spot.branch;
            structureMeshes.push(mesh);
          }
        });
        structureRoot.add(group);
      }
      }
    };
    structureUpdateRef.current = renderStructures;
    renderStructures();

    /* ---------- user-placed build regions ---------- */
    const buildDisposables: { dispose(): void }[] = [];
    const buildMeshes: THREE.Mesh[] = [];
    const buildsRoot = new THREE.Group();
    world.add(buildsRoot);
    const synergyAnimators: Array<(time: number) => void> = [];
    const forestLodGroups: Array<{ treeTrunks: THREE.InstancedMesh; highCanopy: THREE.InstancedMesh; highLimbs: THREE.InstancedMesh; lowCanopy: THREE.InstancedMesh; modelGroup: THREE.Group }> = [];
    let buildRenderToken = 0;
    let buildSceneDisposed = false;
    const createBuildResourceBundle = () => {
      // Compact procedural PBR maps: high visual detail without shipping large image assets.
      const makeBuildTexture = (kind: string, base: string, accent: string) => {
        const canvas = document.createElement('canvas');
        // Adaptive procedural texture resolution: preserve detail without exhausting mobile GPU memory.
        const textureSize = quality === 'high' ? (mobileDevice ? ((kind === 'leaf' || kind === 'bark' || kind === 'wood') ? 1536 : 1024) : (kind === 'leaf' || kind === 'bark' ? 4096 : 2048)) : lowPower ? 512 : mobileDevice ? 1024 : 1536;
        canvas.width = textureSize;
        canvas.height = textureSize;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const textureScale = textureSize / 128;
          ctx.scale(textureScale, textureScale);
          ctx.fillStyle = base;
          ctx.fillRect(0, 0, 128, 128);
          if (kind === 'bark' || kind === 'wood') {
            for (let i = 0; i < 34; i++) {
              const x = (i * 37) % 128;
              ctx.strokeStyle = i % 4 === 0 ? accent : 'rgba(20,12,7,0.28)';
              ctx.lineWidth = i % 5 === 0 ? 2 : 1;
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.bezierCurveTo(x - 7, 34, x + 8, 82, x - 3, 128);
              ctx.stroke();
            }
            for (let i = 0; i < 18; i++) {
              const x = (i * 53) % 128, y = (i * 29) % 128;
              ctx.strokeStyle = 'rgba(15,9,5,0.34)';
              ctx.beginPath(); ctx.ellipse(x, y, 2 + i % 4, 7 + i % 8, 0.12, 0, Math.PI * 2); ctx.stroke();
            }
          } else if (kind === 'panel') {
            ctx.fillStyle = accent;
            ctx.fillRect(4, 4, 120, 120);
            ctx.fillStyle = base;
            for (let y = 8; y < 124; y += 19) for (let x = 8; x < 124; x += 29) {
              ctx.fillRect(x, y, 25, 15);
              ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 1;
              ctx.strokeRect(x + 1, y + 1, 23, 13);
            }
            ctx.strokeStyle = 'rgba(220,240,255,0.7)'; ctx.lineWidth = 2;
            ctx.strokeRect(3, 3, 122, 122);
          } else if (kind === 'roof') {
            for (let y = 0; y < 128; y += 18) {
              const offset = (Math.floor(y / 18) % 2) * 10;
              for (let x = -10 + offset; x < 138; x += 22) {
                ctx.fillStyle = (Math.floor(x / 22) + Math.floor(y / 18)) % 2 ? base : accent;
                ctx.fillRect(x + 1, y + 1, 20, 15);
                ctx.strokeStyle = 'rgba(20,15,12,0.35)'; ctx.strokeRect(x + 1, y + 1, 20, 15);
              }
            }
          } else if (kind === 'leaf') {
            for (let i = 0; i < 85; i++) {
              const x = (i * 47) % 128, y = (i * 71) % 128;
              ctx.fillStyle = i % 3 === 0 ? accent : 'rgba(12,55,25,0.35)';
              ctx.beginPath(); ctx.ellipse(x, y, 2 + i % 4, 5 + i % 5, (i % 7) * 0.4, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = 'rgba(220,245,170,0.35)'; ctx.lineWidth = 0.7;
              ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
            }
          } else if (kind === 'grass') {
            const ground = ctx.createLinearGradient(0, 0, 128, 128);
            ground.addColorStop(0, '#9acb59'); ground.addColorStop(0.48, base); ground.addColorStop(1, '#285b2b');
            ctx.fillStyle = ground; ctx.fillRect(0, 0, 128, 128);
            // Fine crossed blades and tiny soil shadows form a static high-detail grass albedo.
            for (let i = 0; i < 520; i++) {
              const x = (i * 47 + (i % 7) * 13) % 128;
              const y = (i * 83 + (i % 11) * 5) % 128;
              const length = 2.5 + (i % 6) * 1.35;
              const lean = ((i * 17) % 13) - 6;
              ctx.strokeStyle = i % 5 === 0 ? 'rgba(190,224,112,0.78)'
                : i % 3 === 0 ? 'rgba(27,83,34,0.68)' : 'rgba(72,137,53,0.72)';
              ctx.lineWidth = i % 4 === 0 ? 1.15 : 0.72;
              ctx.beginPath(); ctx.moveTo(x, y + length * 0.45);
              ctx.quadraticCurveTo(x + lean * 0.35, y, x + lean, y - length * 0.55); ctx.stroke();
            }
            for (let i = 0; i < 180; i++) {
              const x = (i * 61 + 9) % 128, y = (i * 37 + 21) % 128;
              ctx.fillStyle = i % 2 ? 'rgba(27,54,24,0.22)' : 'rgba(205,190,115,0.14)';
              ctx.beginPath(); ctx.arc(x, y, 0.45 + (i % 3) * 0.35, 0, Math.PI * 2); ctx.fill();
            }
          } else if (kind === 'glass') {
            const gradient = ctx.createLinearGradient(0, 0, 128, 128);
            gradient.addColorStop(0, accent); gradient.addColorStop(0.45, base); gradient.addColorStop(1, 'rgba(210,240,255,0.35)');
            ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
            ctx.strokeStyle = 'rgba(230,250,255,0.45)'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(75, 128); ctx.stroke();
          } else if (kind === 'water') {
            const depth = ctx.createLinearGradient(0, 0, 128, 128);
            depth.addColorStop(0, '#62b9c5'); depth.addColorStop(0.42, base); depth.addColorStop(1, '#062d49');
            ctx.fillStyle = depth; ctx.fillRect(0, 0, 128, 128);
            // Fine, static caustic ribbons: no per-frame water simulation or extra draw loop.
            for (let i = 0; i < 34; i++) {
              const y = (i * 37) % 128, x = (i * 53) % 128;
              ctx.beginPath(); ctx.moveTo(x - 18, y);
              ctx.bezierCurveTo(x - 7, y - 5, x + 9, y + 5, x + 22, y - 1);
              ctx.strokeStyle = i % 3 === 0 ? 'rgba(185,245,238,0.34)' : 'rgba(65,170,190,0.24)';
              ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.1; ctx.stroke();
            }
            for (let i = 0; i < 11; i++) {
              const x = (i * 41 + 13) % 128, y = (i * 67 + 19) % 128;
              ctx.beginPath(); ctx.ellipse(x, y, 4 + (i % 4) * 2, 1.2 + (i % 3) * 0.6, i * 0.43, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(210,250,245,0.28)'; ctx.lineWidth = 0.8; ctx.stroke();
            }
          } else {
            for (let i = 0; i < 260; i++) {
              const x = (i * 73) % 128, y = (i * 41) % 128;
              const r = 0.5 + (i % 4) * 0.55;
              ctx.fillStyle = i % 3 === 0 ? accent : 'rgba(15,18,22,0.18)';
              ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            }
            if (kind === 'stone') {
              for (let i = 0; i < 10; i++) {
                const x = (i * 31) % 128, y = (i * 57) % 128;
                ctx.strokeStyle = 'rgba(20,18,16,0.32)'; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8 + i % 9, y + 4 + i % 7); ctx.stroke();
              }
            }
          }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(2, 2);
        texture.anisotropy = Math.min(mobileDevice ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;
        return texture;
      };
      const buildTextures = {
        bark: makeBuildTexture('bark', '#513824', '#9a7048'),
        wood: makeBuildTexture('wood', '#795238', '#bd8a55'),
        stone: makeBuildTexture('stone', '#64758c', '#a2a9ad'),
        concrete: makeBuildTexture('concrete', '#7d8992', '#b5b9b8'),
        roof: makeBuildTexture('roof', '#354b68', '#66809a'),
        warmRoof: makeBuildTexture('roof', '#965c42', '#c18a65'),
        leaf: makeBuildTexture('leaf', '#28683d', '#8bcf78'),
        grass: makeBuildTexture('grass', '#4f913d', '#a8cf62'),
        glass: makeBuildTexture('glass', '#397eaa', '#b9e7f5'),
        panel: makeBuildTexture('panel', '#17436f', '#397cb0'),
        metal: makeBuildTexture('metal', '#65798a', '#aab9c2'),
        water: makeBuildTexture('water', '#176b88', '#65c5c4'),
      };
      buildDisposables.push(...Object.values(buildTextures));
      const buildMaterials: Record<string, THREE.Material> = {
        // Player-built greenery must stay visibly green even when the planet has no natural life.
        groundPlants: new THREE.MeshBasicMaterial({ color: 0x78b95d, map: buildTextures.leaf }),
        concrete: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, map: buildTextures.concrete, bumpMap: buildTextures.concrete, bumpScale: 0.00022 }),
        bark: new THREE.MeshStandardMaterial({ color: 0xffffff, map: buildTextures.bark, bumpMap: buildTextures.bark, bumpScale: 0.00034, roughness: 0.96 }),
        grass: new THREE.MeshBasicMaterial({ color: 0xa2d86c, map: buildTextures.grass }),
        grassPatch: new THREE.MeshStandardMaterial({
          color: 0xb0dc79, map: buildTextures.grass, bumpMap: buildTextures.grass,
          bumpScale: 0.00072, roughness: 1, metalness: 0,
          emissive: 0x173b0b, emissiveIntensity: 0.18,
        }),
        grassBlade: new THREE.MeshStandardMaterial({
          color: 0xffffff, vertexColors: true, side: THREE.DoubleSide,
          roughness: 0.94, metalness: 0, emissive: 0x071708, emissiveIntensity: 0.08,
        }),
        flowerPetal: new THREE.MeshStandardMaterial({ color: 0xf0d8ef, roughness: 0.78 }),
        flowerGold: new THREE.MeshStandardMaterial({ color: 0xf3c64e, roughness: 0.72 }),
        flowerWhite: new THREE.MeshStandardMaterial({ color: 0xf1eee0, roughness: 0.8 }),
        roofWarm: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, map: buildTextures.warmRoof, bumpMap: buildTextures.warmRoof, bumpScale: 0.00012 }),
        metal: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.68, map: buildTextures.metal }),
        mud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: buildTextures.stone, bumpMap: buildTextures.stone, bumpScale: 0.0003 }),
        reed: new THREE.MeshStandardMaterial({ color: 0x71894a, roughness: 0.92 }),
        reedLight: new THREE.MeshStandardMaterial({ color: 0xa5ad5c, roughness: 0.9 }),
        fruit: new THREE.MeshStandardMaterial({ color: 0xc94e35, roughness: 0.42 }),
        fruitGold: new THREE.MeshStandardMaterial({ color: 0xe7a83d, roughness: 0.42 }),
        lily: new THREE.MeshStandardMaterial({ color: 0x397d4b, roughness: 0.86 }),
        leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, map: buildTextures.leaf, bumpMap: buildTextures.leaf, bumpScale: 0.00024, roughness: 0.88, emissive: 0x102b12, emissiveIntensity: 0.16 }),
        leafLight: new THREE.MeshStandardMaterial({ color: 0xbce9a0, map: buildTextures.leaf, bumpMap: buildTextures.leaf, bumpScale: 0.0002, roughness: 0.84, emissive: 0x142f13, emissiveIntensity: 0.2 }),
        water: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: buildTextures.water, bumpMap: buildTextures.water, bumpScale: 0.00018, vertexColors: true, roughness: 0.2, metalness: 0.06, clearcoat: 0.92, clearcoatRoughness: 0.16 }),
        waterBed: new THREE.MeshStandardMaterial({ color: 0x102c32, roughness: 0.96, metalness: 0.02, map: buildTextures.stone, bumpMap: buildTextures.stone, bumpScale: 0.0005 }),
        waterRipple: new THREE.MeshBasicMaterial({ color: 0xb9f4eb, transparent: true, opacity: 0.28, depthWrite: false }),
        wood: new THREE.MeshStandardMaterial({ color: 0xffffff, map: buildTextures.wood, bumpMap: buildTextures.wood, bumpScale: 0.00022, roughness: 0.9 }),
        stone: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, map: buildTextures.stone, bumpMap: buildTextures.stone, bumpScale: 0.00025 }),
        building: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.12, map: buildTextures.concrete, bumpMap: buildTextures.concrete, bumpScale: 0.0001 }),
        roof: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.08, map: buildTextures.roof, bumpMap: buildTextures.roof, bumpScale: 0.0001 }),
        glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.22, map: buildTextures.glass, emissive: 0x102f48, emissiveIntensity: 0.35 }),
        light: new THREE.MeshStandardMaterial({ color: 0xffd78b, emissive: 0xffb94d, emissiveIntensity: 2.2, roughness: 0.35 }),
        science: new THREE.MeshStandardMaterial({ color: 0x7bb9e7, roughness: 0.36, metalness: 0.28, emissive: 0x174a77, emissiveIntensity: 0.45 }),
        white: new THREE.MeshStandardMaterial({ color: 0xd7e3ef, roughness: 0.48, metalness: 0.22 }),
        purple: new THREE.MeshStandardMaterial({ color: 0x8b77c7, roughness: 0.45, metalness: 0.35, emissive: 0x35205f, emissiveIntensity: 0.6 }),
        panel: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.62, map: buildTextures.panel, emissive: 0x071d32, emissiveIntensity: 0.32 }),
        pickTarget: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
      };
      buildDisposables.push(...Object.values(buildMaterials));
      const waterMaterial = buildMaterials.water as THREE.MeshPhysicalMaterial;
      waterMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.orythWaterTime = grassWindTime;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          '#include <common>\nuniform float orythWaterTime;'
        ).replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
            float orythWaveA = sin(position.x * 210.0 + orythWaterTime * 1.15);
            float orythWaveB = cos(position.y * 175.0 - orythWaterTime * 0.82);
            transformed.z += (orythWaveA * 0.00024 + orythWaveB * 0.00018);`
        );
      };
      waterMaterial.customProgramCacheKey = () => 'oryth-wetland-water-waves-v1';
      waterMaterial.needsUpdate = true;
      // Procedural micro-shading gives placed structures a tactile surface.
      const addStructureShader = (material: THREE.Material) => {
        material.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vOrythBuildPosition;'
          ).replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvOrythBuildPosition = position;'
          );
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vOrythBuildPosition;'
          ).replace(
            '#include <color_fragment>',
            `#include <color_fragment>
              float orythGrain = sin(vOrythBuildPosition.x * 173.0 + sin(vOrythBuildPosition.y * 119.0) * 2.0)
                * sin(vOrythBuildPosition.z * 157.0 + vOrythBuildPosition.y * 83.0);
              float orythBands = 0.5 + 0.5 * sin(vOrythBuildPosition.y * 96.0 + vOrythBuildPosition.x * 31.0);
              diffuseColor.rgb *= 0.975 + orythGrain * 0.018 + (orythBands - 0.5) * 0.018;
              diffuseColor.rgb += vec3(0.012, 0.014, 0.018) * (1.0 - orythBands) * 0.35;`
          );
        };
        material.customProgramCacheKey = () => 'oryth-structure-surface-v1';
        material.needsUpdate = true;
      };
      Object.values(buildMaterials).forEach(addStructureShader);
      buildMaterials.grassBlade.onBeforeCompile = (shader) => {
        shader.uniforms.orythGrassTime = grassWindTime;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          '#include <common>\nuniform float orythGrassTime;'
        ).replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
            float grassPhase = instanceMatrix[3].x * 37.0 + instanceMatrix[3].z * 29.0;
            float grassWind = sin(orythGrassTime * 1.35 + grassPhase)
              + 0.32 * sin(orythGrassTime * 2.1 + grassPhase * 1.7);
            transformed.x += grassWind * position.y * 0.12;`
        );
      };
      buildMaterials.grassBlade.customProgramCacheKey = () => 'oryth-instanced-grass-wind-v1';
      buildMaterials.grassBlade.needsUpdate = true;

      const geometryDetail = quality !== 'low';
      const buildGeometries: Record<string, THREE.BufferGeometry> = {
        sphere: new THREE.SphereGeometry(0.5, geometryDetail ? 40 : 24, geometryDetail ? 28 : 16),
        canopy: (() => {
          const geometry = new THREE.SphereGeometry(0.5, lowPower ? 16 : 24, lowPower ? 12 : 18);
          const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
            const wobble = 1
              + Math.sin(x * 13.0 + z * 8.0) * 0.035
              + Math.sin(y * 17.0 - x * 6.0) * 0.022
              + Math.cos(z * 19.0 + y * 5.0) * 0.018;
            positions.setXYZ(i, x * wobble, y * wobble, z * wobble);
          }
          geometry.computeVertexNormals();
          return geometry;
        })(),
        trunk: new THREE.CylinderGeometry(0.0025, 0.0038, 0.025, geometryDetail ? 16 : 10),
        branch: new THREE.CylinderGeometry(0.0008, 0.0013, 0.014, geometryDetail ? 12 : 8),
        tree: new THREE.IcosahedronGeometry(0.012, geometryDetail ? 3 : 2),
        shrub: new THREE.IcosahedronGeometry(0.007, geometryDetail ? 2 : 1),
        grassBlade: (() => {
          // Four curved segments create a tapered, two-sided blade with a fine tip.
          const positions: number[] = [];
          const uvs: number[] = [];
          const indices: number[] = [];
          const segments = lowPower ? 3 : 4;
          for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const halfWidth = 0.00062 * Math.pow(1 - t, 0.82) + 0.000025;
            const curve = 0.0009 * t * t;
            positions.push(-halfWidth + curve, t, 0, halfWidth + curve, t, 0);
            uvs.push(0, t, 1, t);
            if (i < segments) {
              const a = i * 2;
              indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            }
          }
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
          geometry.setIndex(indices);
          geometry.computeVertexNormals();
          return geometry;
        })(),
        grassPatch: (() => {
          // One softly lobed, continuous carpet per tree; reused by every tree in the grove.
          const geometry = new THREE.CircleGeometry(1, lowPower ? 28 : 48);
          const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 1; i < positions.count; i++) {
            const angle = Math.atan2(positions.getY(i), positions.getX(i));
            const wobble = 0.91
              + 0.055 * Math.sin(angle * 3 + 0.8)
              + 0.035 * Math.cos(angle * 5 + 1.7)
              + 0.018 * Math.sin(angle * 9 + 0.4);
            positions.setXY(i, positions.getX(i) * wobble, positions.getY(i) * wobble);
          }
          geometry.computeVertexNormals();
          return geometry;
        })(),
        box: new THREE.BoxGeometry(1, 1, 1),
        dome: new THREE.SphereGeometry(0.012, geometryDetail ? 40 : 24, geometryDetail ? 24 : 16, 0, Math.PI * 2, 0, Math.PI / 2),
        dish: new THREE.SphereGeometry(0.011, geometryDetail ? 40 : 24, geometryDetail ? 24 : 16, 0, Math.PI * 2, 0, Math.PI / 2),
        mast: new THREE.CylinderGeometry(0.001, 0.0015, 0.025, geometryDetail ? 14 : 9),
        wheel: new THREE.TorusGeometry(0.0045, 0.0014, geometryDetail ? 12 : 8, geometryDetail ? 32 : 20),
        cone: new THREE.ConeGeometry(0.009, 0.012, geometryDetail ? 20 : 12),
        cylinder: new THREE.CylinderGeometry(0.002, 0.002, 0.014, geometryDetail ? 18 : 12),
        waterRipple: new THREE.TorusGeometry(1, 0.035, lowPower ? 5 : 7, lowPower ? 28 : 44),
        pickTarget: new THREE.SphereGeometry(0.075, 12, 8),
      };
      buildDisposables.push(...Object.values(buildGeometries));
      const up = new THREE.Vector3(0, 1, 0);
      const addMesh = (parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.rotation.set(rx, ry, rz);
        parent.add(mesh);
        return mesh;
      };
      const hashText = (text: string) => {
        let h = 2166136261;
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
        return h >>> 0;
      };
      const addTree = (parent: THREE.Group, x: number, z: number, size: number, fruit = false, variant = 0) => {
        addMesh(parent, buildGeometries.trunk, buildMaterials.bark, x, 0.013 * size, z, 1.15 * size, size, 1.15 * size);
        // Exposed root flares and branching limbs break up the simple pole silhouette.
        for (let root = 0; root < (lowPower ? 1 : 3); root++) {
          const a = root * Math.PI / 2 + variant * 0.41;
          addMesh(parent, buildGeometries.branch, buildMaterials.bark,
            x + Math.cos(a) * 0.0038 * size, 0.0045 * size, z + Math.sin(a) * 0.0038 * size,
            1.05 * size, 0.42 * size, 0.8 * size, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
        }
        for (let limb = 0; limb < (lowPower ? 2 : 4); limb++) {
          const a = limb * Math.PI / 2 + variant * 0.7;
          const branch = addMesh(parent, buildGeometries.branch, buildMaterials.wood,
            x + Math.cos(a) * 0.004 * size, 0.025 * size, z + Math.sin(a) * 0.004 * size,
            1.05 * size, 0.9 * size, 1.05 * size, Math.sin(a) * 0.72, 0, -Math.cos(a) * 0.72);
          branch.rotation.order = 'XYZ';
        }
        const crownY = 0.035 * size;
        // Multiple overlapping leaf masses create an irregular, natural canopy.
        const canopy = [
          [0, 0, 0, 0.0105, 0.012, 0.0105],
          [-0.008, -0.002, 0.003, 0.008, 0.009, 0.008],
          [0.008, -0.001, -0.004, 0.0085, 0.010, 0.0085],
          [-0.003, 0.006, -0.007, 0.0075, 0.0085, 0.0075],
          [0.004, 0.007, 0.007, 0.008, 0.009, 0.008],
          [-0.010, 0.004, -0.004, 0.0065, 0.007, 0.0065],
          [0.010, 0.003, 0.004, 0.0065, 0.0075, 0.0065],
        ];
        canopy.forEach(([ox, oy, oz, sx, sy, sz], leafIndex) => {
          if (lowPower && leafIndex > 2) return;
          const crown = addMesh(parent, buildGeometries.canopy,
            (leafIndex + variant) % 3 === 0 ? buildMaterials.leafLight : buildMaterials.leaf,
            x + ox * size, crownY + oy * size, z + oz * size,
            sx * size, sy * size * 1.28, sz * size);
          crown.rotation.y = (variant * 0.37 + leafIndex * 0.71) % (Math.PI * 2);
        });
        // A raised central crown and two offset upper lobes give the canopy a rounded,
        // layered silhouette that remains visibly volumetric from a top-down camera.
        addMesh(parent, buildGeometries.canopy, buildMaterials.leafLight,
          x - 0.0025 * size, crownY + 0.0085 * size, z + 0.0015 * size,
          0.0068 * size, 0.0085 * size, 0.0068 * size);
        if (!lowPower) {
          addMesh(parent, buildGeometries.canopy, buildMaterials.leaf,
            x + 0.006 * size, crownY + 0.0035 * size, z - 0.004 * size,
            0.0065 * size, 0.0075 * size, 0.0065 * size);
          addMesh(parent, buildGeometries.canopy, buildMaterials.leafLight,
            x - 0.006 * size, crownY + 0.0025 * size, z - 0.003 * size,
            0.006 * size, 0.007 * size, 0.006 * size);
        }
        if (fruit) {
          for (let f = 0; f < (lowPower ? 2 : 4); f++) {
            const a = f * Math.PI / 2 + variant * 0.31;
            addMesh(parent, buildGeometries.sphere, f % 2 ? buildMaterials.fruitGold : buildMaterials.fruit,
              x + Math.cos(a) * 0.009 * size, crownY + (f % 2) * 0.003 * size,
              z + Math.sin(a) * 0.009 * size, 0.0022 * size, 0.0025 * size, 0.0022 * size);
          }
        }
      };
      const addWindow = (parent: THREE.Group, x: number, y: number, z: number, w = 0.0028, h = 0.004) =>
        addMesh(parent, buildGeometries.box, buildMaterials.glass, x, y, z, w, h, 0.0008);
      const addSolarArray = (parent: THREE.Group, x: number, z: number, scale = 1, angle = 0) => {
        for (let row = 0; row < 2; row++) {
          addMesh(parent, buildGeometries.mast, buildMaterials.metal, x + (row - 0.5) * 0.012 * scale, 0.006 * scale, z,
            0.48 * scale, 0.5 * scale, 0.48 * scale);
        }
        const panel = addMesh(parent, buildGeometries.box, buildMaterials.panel, x, 0.011 * scale, z,
          0.025 * scale, 0.002 * scale, 0.018 * scale, -0.22, angle, 0.08);
        panel.castShadow = false;
        for (let stripe = -1; stripe <= 1; stripe++) {
          addMesh(parent, buildGeometries.box, buildMaterials.metal,
            x + stripe * 0.007 * scale, 0.012 * scale, z,
            0.00055 * scale, 0.0022 * scale, 0.018 * scale, -0.22, angle, 0.08);
        }
      };
      const addHouse = (parent: THREE.Group, x: number, z: number, variant = 0) => {
        const w = 0.014 + (variant % 2) * 0.003;
        const h = 0.014 + (variant % 3) * 0.002;
        addMesh(parent, buildGeometries.box, buildMaterials.building, x, h / 2 + 0.003, z, w, h, 0.013);
        // Two sloped roof planes form a recognizable pitched roof rather than a cone.
        addMesh(parent, buildGeometries.box, variant % 2 ? buildMaterials.roof : buildMaterials.roofWarm,
          x - w * 0.24, h + 0.005, z, w * 0.58, 0.0025, 0.017, 0, 0, -0.48);
        addMesh(parent, buildGeometries.box, variant % 2 ? buildMaterials.roof : buildMaterials.roofWarm,
          x + w * 0.24, h + 0.005, z, w * 0.58, 0.0025, 0.017, 0, 0, 0.48);
        addMesh(parent, buildGeometries.box, buildMaterials.wood, x, 0.007, z + 0.0068, 0.003, 0.008, 0.0009);
        addWindow(parent, x - 0.0045, h * 0.62, z + 0.0069);
        addWindow(parent, x + 0.0045, h * 0.62, z + 0.0069);
        addWindow(parent, x - w * 0.51, h * 0.58, z - 0.002, 0.0008, 0.0035);
        if (variant % 2 === 0) {
          addMesh(parent, buildGeometries.cylinder, buildMaterials.roofWarm, x + w * 0.28, h + 0.009, z - 0.004, 0.48, 0.62, 0.48);
          addMesh(parent, buildGeometries.box, buildMaterials.wood, x, 0.005, z - 0.007, 0.002, 0.005, 0.001);
        }
      };
      return { buildTextures, buildMaterials, buildGeometries, up, addMesh, hashText, addTree, addWindow, addSolarArray, addHouse, renderBuildRegion, regionGroups, disposeRegion };
    };
    type BuildResourceBundle = ReturnType<typeof createBuildResourceBundle>;
    let buildResourceBundle: BuildResourceBundle | null = null;
    const getBuildResourceBundle = (): BuildResourceBundle => {
      if (!buildResourceBundle) buildResourceBundle = createBuildResourceBundle();
      return buildResourceBundle;
    };
    type RegionRenderCache = { signature: string; group: THREE.Group; disposables: { dispose(): void }[]; pickMeshes: THREE.Mesh[] };
    const regionGroups = new Map<string, RegionRenderCache>();
    const disposeRegion = (cached: RegionRenderCache) => {
      cached.group.parent?.remove(cached.group);
      cached.disposables.forEach((resource) => resource.dispose());
    };
    const renderBuildRegion = (region: BuildRegion): RegionRenderCache => {
      const renderToken = buildRenderToken;
      const { buildMaterials, buildGeometries, up, addMesh, hashText, addTree, addWindow, addSolarArray, addHouse } = getBuildResourceBundle();
      const regionDisposables: { dispose(): void }[] = [];
      const regionPickMeshes: THREE.Mesh[] = [];
        const dir = new THREE.Vector3(...region.position).normalize();
        const cluster = new THREE.Group();
        cluster.position.copy(dir).multiplyScalar(1.006);
        cluster.quaternion.setFromUnitVectors(up, dir);

        const count = region.itemId === 'grove'
          ? Math.min(lowPower ? 8 : 28, Math.max(lowPower ? 5 : 20, region.units * (lowPower ? 4 : 12)))
          : region.itemId === 'orchard'
            ? Math.min(lowPower ? 7 : 24, Math.max(lowPower ? 4 : 15, region.units * (lowPower ? 3 : 9)))
            : Math.min(lowPower ? 4 : 14, Math.max(1, region.units));
        const seedValue = hashText(region.id + region.itemId);
        const seedAngle = ((seedValue % 1000) / 1000) * Math.PI * 2;
        const scatter = (i: number, total = count) => {
          const a = i * 2.399963229728653 + seedAngle;
          const r = region.radius * 0.7 * Math.sqrt((i + 0.7) / (total + 0.5));
          return { x: Math.cos(a) * r, z: Math.sin(a) * r };
        };

        // Small planted pockets and natural stones soften the footprint of every
        // built structure; individual patches avoid a single artificial green disk.
        if (region.itemId !== 'wetland' && region.itemId !== 'grove' && region.itemId !== 'orchard') {
          const gardenCount = lowPower ? 4 : 8;
          for (let garden = 0; garden < gardenCount; garden++) {
            const angle = seedAngle + garden * 2.399963229728653;
            const distance = region.radius * (0.48 + ((garden * 17 + seedValue) % 9) / 18);
            const gx = Math.cos(angle) * distance, gz = Math.sin(angle) * distance * 0.78;
            const size = region.radius * (0.07 + (garden % 3) * 0.012);
            const patch = addMesh(cluster, buildGeometries.grassPatch, buildMaterials.grassPatch,
              gx, 0.0027, gz, size, size * (0.72 + (garden % 2) * 0.18), 1, -Math.PI / 2);
            patch.rotation.y = angle * 0.7;
            patch.renderOrder = 1;
            if (garden % 2 === 0) {
              addMesh(cluster, buildGeometries.shrub, buildMaterials.grass,
                gx * 1.04, 0.0035, gz * 1.04, 0.65, 0.4, 0.72);
            }
          }
        }

        if (region.itemId === 'wetland') {
          // One continuous radial water surface with irregular banks, shallow shelves and deeper pools.
          const waterSegments = lowPower ? 32 : 64;
          const waterRings = lowPower ? 6 : 10;
          const waterVertices: number[] = [];
          const waterColors: number[] = [];
          const waterIndices: number[] = [];
          const shallowWater = new THREE.Color('#4f9d91');
          const deepWater = new THREE.Color('#123d48');
          for (let ring = 0; ring <= waterRings; ring++) {
            const radius = ring / waterRings;
            for (let segment = 0; segment <= waterSegments; segment++) {
              const angle = (segment / waterSegments) * Math.PI * 2;
              const edgeNoise = 1
                + 0.075 * Math.sin(angle * 3 + seedValue % 17)
                + 0.035 * Math.cos(angle * 7 + seedValue % 11)
                + 0.018 * Math.sin(angle * 11 + seedValue % 23);
              const r = radius * edgeNoise;
              const poolVariation = 0.5 + 0.5 * Math.sin(angle * 2.0 + radius * 8.0 + seedAngle);
              const depth = radius * radius * (0.0012 + poolVariation * 0.0011);
              waterVertices.push(
                Math.cos(angle) * r,
                Math.sin(angle) * r,
                -0.00015 - depth
              );
              const waterColor = shallowWater.clone().lerp(deepWater, Math.min(1, radius * 0.82 + poolVariation * 0.12));
              waterColors.push(waterColor.r, waterColor.g, waterColor.b);
            }
          }
          for (let ring = 0; ring < waterRings; ring++) {
            for (let segment = 0; segment < waterSegments; segment++) {
              const a = ring * (waterSegments + 1) + segment;
              const b = a + waterSegments + 1;
              waterIndices.push(a, b, a + 1, b, b + 1, a + 1);
            }
          }
          const waterGeo = new THREE.BufferGeometry();
          waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterVertices, 3));
          waterGeo.setAttribute('color', new THREE.Float32BufferAttribute(waterColors, 3));
          waterGeo.setIndex(waterIndices);
          waterGeo.computeVertexNormals();
          regionDisposables.push(waterGeo);
          // A recessed, irregular dark basin under the water gives the pond visible depth.
          const basinGeo = waterGeo.clone();
          const basinPositions = basinGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let v = 0; v < basinPositions.count; v++) {
            const radius = Math.min(1, Math.hypot(basinPositions.getX(v), basinPositions.getY(v)));
            basinPositions.setZ(v, -0.0015 - (1 - radius) * 0.009);
          }
          basinGeo.computeVertexNormals();
          regionDisposables.push(basinGeo);
          addMesh(cluster, basinGeo, buildMaterials.waterBed, 0, 0.005, 0,
            region.radius * 0.65, region.radius * 0.46, 1, -Math.PI / 2);
          const pond = addMesh(cluster, waterGeo, buildMaterials.water, 0, 0.0055, 0,
            region.radius * 0.62, region.radius * 0.43, 1, -Math.PI / 2);
          pond.renderOrder = 1;
          // A few static surface rings suggest gentle ripples without continuous animation cost.
          for (let ripple = 0; ripple < (lowPower ? 1 : 3); ripple++) {
            const angle = seedAngle + ripple * 2.1;
            const rippleMesh = addMesh(cluster, buildGeometries.waterRipple, buildMaterials.waterRipple,
              Math.cos(angle) * region.radius * 0.13, 0.0062 + ripple * 0.00003,
              Math.sin(angle) * region.radius * 0.09,
              region.radius * (0.055 + ripple * 0.018), region.radius * (0.038 + ripple * 0.014), 1, -Math.PI / 2);
            rippleMesh.renderOrder = 2;
          }
          for (let bank = 0; bank < (lowPower ? 8 : 15); bank++) {
            const a = bank * 2.399963229728653 + seedAngle;
            const r = region.radius * (0.56 + 0.05 * Math.sin(bank * 1.7));
            const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7;
            addMesh(cluster, buildGeometries.shrub, buildMaterials.mud, x, 0.0028, z, 1.1, 0.42, 0.8);
            if (bank % 2 === 0) addMesh(cluster, buildGeometries.shrub, buildMaterials.stone, x * 1.08, 0.004, z * 1.08, 0.5, 0.42, 0.55);
          }
          const reeds = Math.min(lowPower ? 8 : 24, Math.max(lowPower ? 4 : 10, count + 5));
          for (let i = 0; i < reeds; i++) {
            const a = i * 2.399963229728653 + seedAngle;
            const r = region.radius * (0.48 + (i % 4) * 0.045);
            const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.72;
            for (let stalk = 0; stalk < 2; stalk++) {
              const lean = a + stalk * 1.2;
              const h = 0.018 + ((i + stalk) % 4) * 0.003;
              const stem = addMesh(cluster, buildGeometries.branch, buildMaterials.reed,
                x + stalk * 0.002, h * 0.5 + 0.003, z, 0.75, h / 0.014, 0.75, 0, 0, Math.cos(lean) * 0.2);
              stem.rotation.x = Math.sin(lean) * 0.16;
              addMesh(cluster, buildGeometries.sphere, buildMaterials.reedLight,
                x + stalk * 0.002, h + 0.004, z, 0.0018, 0.0045, 0.0018);
            }
          }
          const lilyShape = new THREE.Shape();
          lilyShape.absarc(0, 0, 1, 0.18, Math.PI * 2 - 0.18, false);
          lilyShape.lineTo(0, 0);
          lilyShape.closePath();
          const lilyGeometry = new THREE.ShapeGeometry(lilyShape, lowPower ? 10 : 18);
          buildDisposables.push(lilyGeometry);
          for (let i = 0; i < (lowPower ? 3 : 5); i++) {
            const a = i * 2.4 + seedAngle;
            const x = Math.cos(a) * region.radius * 0.24;
            const z = Math.sin(a) * region.radius * 0.16;
            const pad = addMesh(cluster, lilyGeometry, buildMaterials.lily,
              x, 0.006, z, 0.006, 0.006, 0.006, -Math.PI / 2, a, 0);
            pad.renderOrder = 2;
            if (i % 2 === 0) {
              const flower = addMesh(cluster, buildGeometries.sphere, buildMaterials.flowerPetal,
                x, 0.0075, z, 0.0017, 0.0008, 0.0017);
              flower.renderOrder = 3;
              addMesh(cluster, buildGeometries.sphere, buildMaterials.flowerGold,
                x, 0.0082, z, 0.0007, 0.0006, 0.0007);
            }
          }
        } else if (region.itemId === 'grove') {
          // Region-based forest: one shared ground mask, shared tree batches and one grass batch.
          const random01 = (value: number) => {
            const n = Math.sin(value * 127.1 + seedValue * 0.013) * 43758.5453;
            return n - Math.floor(n);
          };

          // A single irregular vegetation carpet belongs to the whole grove, never to a tree.
          const regionMask = buildGeometries.grassPatch.clone();
          const maskPositions = regionMask.getAttribute('position') as THREE.BufferAttribute;
          for (let vertex = 1; vertex < maskPositions.count; vertex++) {
            const px = maskPositions.getX(vertex);
            const pz = maskPositions.getY(vertex);
            const angle = Math.atan2(pz, px);
            const edgeNoise = 0.91
              + Math.sin(angle * 3.0 + seedAngle) * 0.045
              + Math.cos(angle * 5.0 + seedAngle * 0.7) * 0.028
              + Math.sin(angle * 9.0 + seedAngle * 1.3) * 0.014;
            maskPositions.setXY(vertex, px * edgeNoise, pz * edgeNoise);
          }
          const floorUv = regionMask.getAttribute('uv');
          if (floorUv) regionMask.setAttribute('uv2', floorUv.clone());
          regionMask.computeVertexNormals();
          buildDisposables.push(regionMask);
          const forestFloor = addMesh(
            cluster, regionMask, buildMaterials.grassPatch,
            0, 0.0019, 0,
            region.radius * 0.94, region.radius * 0.88, 1, -Math.PI / 2
          );
          forestFloor.renderOrder = 1;

          // Repeated tree parts are instanced per grove: draw calls stay constant as tree count grows.
          const treeTrunks = new THREE.InstancedMesh(buildGeometries.trunk, buildMaterials.bark, count);
          const treeCanopies = new THREE.InstancedMesh(buildGeometries.canopy, buildMaterials.leaf, count * 4);
          const treeLimbs = new THREE.InstancedMesh(buildGeometries.branch, buildMaterials.wood, count * 4);
          treeTrunks.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          treeCanopies.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          treeLimbs.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          const treeDummy = new THREE.Object3D();
          const canopyTint = new THREE.Color();
          let limbIndex = 0;
          let canopyIndex = 0;
          const treePlacements: Array<{ x: number; z: number; size: number; rotation: number; index: number }> = [];

          for (let i = 0; i < count; i++) {
            const angle = seedAngle + random01(i + 1) * Math.PI * 2;
            const spread = region.radius * (0.12 + random01(i + 19) * 0.62);
            const x = Math.cos(angle) * spread * (0.68 + random01(i + 37) * 0.58);
            const z = Math.sin(angle) * spread * (0.58 + random01(i + 53) * 0.82);
            const size = 0.78 + random01(i + 71) * 0.34;
            const rotation = random01(i + 83) * Math.PI * 2;
            treePlacements.push({ x, z, size, rotation, index: i });

            treeDummy.position.set(x, 0.013 * size, z);
            treeDummy.rotation.set(0, rotation, 0);
            treeDummy.scale.set(1.15 * size, size, 1.15 * size);
            treeDummy.updateMatrix();
            treeTrunks.setMatrixAt(i, treeDummy.matrix);

            // Four overlapping instanced crown lobes retain a dense, volumetric canopy.
            for (let lobe = 0; lobe < 4; lobe++) {
              const lobeAngle = rotation + lobe * Math.PI * 0.5;
              const lobeRadius = lobe === 0 ? 0 : 0.0058 * size;
              treeDummy.position.set(
                x + Math.cos(lobeAngle) * lobeRadius,
                (0.041 + (lobe === 3 ? 0.008 : (lobe % 2) * 0.002)) * size,
                z + Math.sin(lobeAngle) * lobeRadius
              );
              treeDummy.rotation.set(
                random01(i * 7 + lobe + 89) * 0.12,
                rotation + lobe * 0.31,
                random01(i * 11 + lobe + 97) * 0.1
              );
              const crownScale = lobe === 0 ? 0.036 : 0.027 + random01(i * 13 + lobe + 101) * 0.006;
              treeDummy.scale.set(crownScale * size, (crownScale * 1.18) * size, crownScale * size);
              treeDummy.updateMatrix();
              treeCanopies.setMatrixAt(canopyIndex, treeDummy.matrix);
              canopyTint.setHSL(
                0.255 + random01(i * 17 + lobe + 103) * 0.055,
                0.48 + random01(i * 19 + lobe + 107) * 0.2,
                0.27 + random01(i * 23 + lobe + 109) * 0.18
              );
              treeCanopies.setColorAt(canopyIndex, canopyTint);
              canopyIndex++;
            }

            for (let limb = 0; limb < 4; limb++) {
              const limbAngle = rotation + limb * Math.PI * 0.5;
              treeDummy.position.set(
                x + Math.cos(limbAngle) * 0.004 * size,
                0.025 * size,
                z + Math.sin(limbAngle) * 0.004 * size
              );
              treeDummy.rotation.set(
                Math.sin(limbAngle) * 0.72,
                0,
                -Math.cos(limbAngle) * 0.72
              );
              treeDummy.scale.set(1.05 * size, 0.9 * size, 1.05 * size);
              treeDummy.updateMatrix();
              treeLimbs.setMatrixAt(limbIndex++, treeDummy.matrix);
            }
          }

          treeTrunks.instanceMatrix.needsUpdate = true;
          treeCanopies.count = canopyIndex;
          treeCanopies.instanceMatrix.needsUpdate = true;
          treeLimbs.count = limbIndex;
          treeLimbs.instanceMatrix.needsUpdate = true;
          treeTrunks.computeBoundingSphere();
          treeCanopies.computeBoundingSphere();
          treeLimbs.computeBoundingSphere();
          cluster.add(treeTrunks, treeLimbs, treeCanopies);
          // Distance-aware canopy LOD: distant groves collapse four crown lobes into one low-poly crown.
          const lowCanopy = new THREE.InstancedMesh(buildGeometries.tree, buildMaterials.leaf, count);
          lowCanopy.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          for (let i = 0; i < treePlacements.length; i++) {
            const placement = treePlacements[i];
            treeDummy.position.set(placement.x, 0.044 * placement.size, placement.z);
            treeDummy.rotation.set(0, placement.rotation, 0);
            treeDummy.scale.set(0.044 * placement.size, 0.05 * placement.size, 0.044 * placement.size);
            treeDummy.updateMatrix();
            lowCanopy.setMatrixAt(i, treeDummy.matrix);
          }
          lowCanopy.instanceMatrix.needsUpdate = true;
          lowCanopy.computeBoundingSphere();
          lowCanopy.visible = false;
          cluster.add(lowCanopy);
          const modelGroup = new THREE.Group();
          modelGroup.visible = false;
          cluster.add(modelGroup);
          forestLodGroups.push({ treeTrunks, highCanopy: treeCanopies, highLimbs: treeLimbs, lowCanopy, modelGroup });

          // Load the four bundled tree species once, then instance each species across the grove.
          // The procedural canopy remains visible until every model is ready or if loading fails.
          {
            const treeModelSpecs = lowPower ? [
              { url: '/assets/forest/tree-oak.glb', select: (i: number) => i % 2 === 0 },
              { url: '/assets/forest/tree-pine-a.glb', select: (i: number) => i % 2 === 1 },
            ] : [
              { url: '/assets/forest/tree-oak.glb', select: (i: number) => i % 4 === 0 },
              { url: '/assets/forest/tree-pine-a.glb', select: (i: number) => i % 4 === 1 },
              { url: '/assets/forest/tree-pine-b.glb', select: (i: number) => i % 4 === 2 },
              { url: '/assets/forest/tree-detailed.glb', select: (i: number) => i % 4 === 3 },
            ];
            void Promise.all(treeModelSpecs.map((spec) => loadForestModel(spec.url))).then((models) => {
              if (buildSceneDisposed || renderToken !== buildRenderToken) return;
              const modelDummy = new THREE.Object3D();
              for (let modelIndex = 0; modelIndex < treeModelSpecs.length; modelIndex++) {
                const selected = treePlacements.filter((placement) => treeModelSpecs[modelIndex].select(placement.index));
                if (!selected.length) continue;
                const model = models[modelIndex];
                model.updateMatrixWorld(true);
                const bounds = new THREE.Box3().setFromObject(model);
                const modelHeight = Math.max(0.0001, bounds.max.y - bounds.min.y);
                model.traverse((object) => {
                  if (!(object instanceof THREE.Mesh)) return;
                  const instances = new THREE.InstancedMesh(object.geometry, object.material, selected.length);
                  instances.instanceMatrix.setUsage(THREE.StaticDrawUsage);
                  const childMatrix = object.matrixWorld.clone();
                  for (let instance = 0; instance < selected.length; instance++) {
                    const placement = selected[instance];
                    const targetHeight = region.radius * (0.55 + placement.size * 0.14);
                    const scale = targetHeight / modelHeight;
                    modelDummy.position.set(placement.x, 0.002 - bounds.min.y * scale, placement.z);
                    modelDummy.rotation.set(0, placement.rotation, 0);
                    modelDummy.scale.setScalar(scale);
                    modelDummy.updateMatrix();
                    modelDummy.matrix.multiply(childMatrix);
                    instances.setMatrixAt(instance, modelDummy.matrix);
                  }
                  instances.instanceMatrix.needsUpdate = true;
                  instances.computeBoundingSphere();
                  modelGroup.add(instances);
                });
              }
              modelGroup.userData.ready = true;
              modelGroup.visible = true;
            }).catch(() => {
              // Keep the procedural grove visible if a bundled model fails to load.
            });
          }

          // Grass is sampled over the whole region mask, not around individual tree roots.
          const maxBlades = count * (lowPower ? 22 : 64);
          const grassBladeMesh = new THREE.InstancedMesh(
            buildGeometries.grassBlade, buildMaterials.grassBlade, maxBlades
          );
          grassBladeMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
          const bladeTransform = new THREE.Object3D();
          const bladeTint = new THREE.Color();
          let bladeIndex = 0;
          for (let blade = 0; blade < maxBlades; blade++) {
            const bladeAngle = random01(blade * 7 + 401) * Math.PI * 2;
            const bladeRadius = Math.sqrt(random01(blade * 11 + 419)) * region.radius * 0.86;
            const bladeX = Math.cos(bladeAngle) * bladeRadius;
            const bladeZ = Math.sin(bladeAngle) * bladeRadius * 0.82;
            const bladeHeight = 0.0055 + random01(blade * 13 + 431) * 0.0085;
            const bladeWidth = 0.72 + random01(blade * 17 + 443) * 0.72;
            bladeTransform.position.set(bladeX, 0.0030, bladeZ);
            bladeTransform.rotation.set(0, random01(blade * 19 + 457) * Math.PI * 2, 0);
            bladeTransform.scale.set(bladeWidth, bladeHeight, 1);
            bladeTransform.updateMatrix();
            grassBladeMesh.setMatrixAt(bladeIndex, bladeTransform.matrix);
            const shade = random01(blade * 23 + 463);
            bladeTint.setHSL(0.255 + shade * 0.055, 0.48 + shade * 0.2, 0.27 + shade * 0.22);
            grassBladeMesh.setColorAt(bladeIndex, bladeTint);
            bladeIndex++;
          }
          grassBladeMesh.count = bladeIndex;
          grassBladeMesh.instanceMatrix.needsUpdate = true;
          if (grassBladeMesh.instanceColor) grassBladeMesh.instanceColor.needsUpdate = true;
          grassBladeMesh.computeBoundingSphere();
          grassBladeMesh.frustumCulled = true;
          cluster.add(grassBladeMesh);

          // Small undergrowth accents are distributed across the region, not attached to trees.
          const undergrowthCount = lowPower ? 5 : 11;
          for (let plant = 0; plant < undergrowthCount; plant++) {
            const plantAngle = seedAngle + random01(plant + 521) * Math.PI * 2;
            const plantRadius = region.radius * (0.18 + random01(plant + 547) * 0.68);
            const px = Math.cos(plantAngle) * plantRadius;
            const pz = Math.sin(plantAngle) * plantRadius * 0.82;
            addMesh(cluster, buildGeometries.shrub, buildMaterials.grass,
              px, 0.0032, pz,
              0.62 + random01(plant + 557) * 0.5,
              0.36 + random01(plant + 563) * 0.3,
              0.72 + random01(plant + 569) * 0.4);
            if (plant % 3 === 0) {
              addMesh(cluster, buildGeometries.shrub, buildMaterials.stone,
                px + 0.012, 0.0028, pz - 0.008, 0.48, 0.34, 0.52);
            }
          }
        } else if (region.itemId === 'orchard') {
          const columns = Math.max(2, Math.ceil(Math.sqrt(count)));
          const rows = Math.ceil(count / columns);
          const spacing = region.radius * 0.48;
          const orchardFloor = addMesh(cluster, buildGeometries.grassPatch, buildMaterials.grassPatch,
            0, 0.0026, 0, region.radius * 0.86, region.radius * 0.74, 1, -Math.PI / 2);
          orchardFloor.renderOrder = 1;
          for (let i = 0; i < count; i++) {
            const row = Math.floor(i / columns), column = i % columns;
            const x = (column - (columns - 1) / 2) * spacing;
            const z = (row - (rows - 1) / 2) * spacing;
            addTree(cluster, x, z, 0.9 + (i % 3) * 0.08, true, i);
            if (i % 3 === 0) {
              addMesh(cluster, buildGeometries.shrub, buildMaterials.grass,
                x + 0.026, 0.0034, z - 0.018, 0.48, 0.32, 0.55);
            }
          }
          // Low orchard boundary posts make the cultivated rows legible without a platform.
          for (let side = -1; side <= 1; side += 2) {
            for (let i = 0; i < rows; i++) {
              const z = (i - (rows - 1) / 2) * spacing;
              addMesh(cluster, buildGeometries.branch, buildMaterials.wood, side * spacing * columns * 0.52, 0.0045, z, 0.45, 0.45, 0.45);
            }
          }
        } else if (region.itemId === 'settlement') {
          const houses = Math.min(lowPower ? 6 : 12, Math.max(lowPower ? 2 : 3, count));
          for (let i = 0; i < houses; i++) {
            const { x, z } = scatter(i, houses);
            addHouse(cluster, x, z, i);
            if (i % 3 === 0) {
              addMesh(cluster, buildGeometries.cylinder, buildMaterials.metal, x + 0.012, 0.007, z - 0.006, 1, 0.8, 1);
            }
          }
          // Curving footpaths connect the houses.
          for (let i = 0; i < 7; i++) {
            const a = seedAngle + i * 0.42;
            addMesh(cluster, buildGeometries.box, buildMaterials.concrete,
              Math.cos(a) * region.radius * 0.18, 0.0022, Math.sin(a) * region.radius * 0.18,
              region.radius * 0.34, 0.0012, 0.004, 0, a, 0);
          }
          addTree(cluster, -region.radius * 0.36, region.radius * 0.25, 0.55, false, 2);
          addTree(cluster, region.radius * 0.34, -region.radius * 0.2, 0.52, false, 3);
        } else if (region.itemId === 'solar-grid') {
          const arrays = Math.min(lowPower ? 6 : 12, Math.max(lowPower ? 3 : 4, count));
          for (let i = 0; i < arrays; i++) {
            const { x, z } = scatter(i, arrays);
            addSolarArray(cluster, x, z, 0.8 + (i % 3) * 0.1, i * 0.08);
          }
          addMesh(cluster, buildGeometries.box, buildMaterials.concrete, 0, 0.005, 0, 0.025, 0.01, 0.02);
          addMesh(cluster, buildGeometries.box, buildMaterials.metal, 0, 0.012, 0, 0.018, 0.006, 0.014);
          addMesh(cluster, buildGeometries.box, buildMaterials.light, 0.004, 0.016, 0, 0.002, 0.002, 0.002);
        } else if (region.itemId === 'city-district') {
          const buildings = Math.min(lowPower ? 8 : 18, Math.max(lowPower ? 3 : 5, count));
          for (let i = 0; i < buildings; i++) {
            const { x, z } = scatter(i, buildings);
            const floors = 3 + (i * 3) % 7;
            const h = 0.018 + floors * 0.004;
            const w = 0.009 + (i % 3) * 0.002;
            addMesh(cluster, buildGeometries.box, buildMaterials.building, x, h / 2 + 0.003, z, w, h, w * 0.9);
            addMesh(cluster, buildGeometries.box, i % 3 === 0 ? buildMaterials.roofWarm : buildMaterials.roof,
              x, h + 0.004, z, w * 1.08, 0.002, w);
            for (let floor = 0; floor < floors; floor++) {
              addWindow(cluster, x - w * 0.27, 0.006 + floor * 0.004, z + w * 0.47, 0.0018, 0.0022);
              addWindow(cluster, x + w * 0.27, 0.006 + floor * 0.004, z + w * 0.47, 0.0018, 0.0022);
            }
            if (i % 4 === 0) addMesh(cluster, buildGeometries.mast, buildMaterials.light, x, h + 0.01, z);
          }
          for (let i = 0; i < 5; i++) {
            const a = seedAngle + i * 0.52;
            addMesh(cluster, buildGeometries.box, buildMaterials.concrete,
              Math.cos(a) * region.radius * 0.18, 0.0025, Math.sin(a) * region.radius * 0.18,
              region.radius * 0.5, 0.0014, 0.005, 0, a, 0);
          }
        } else if (region.itemId === 'laboratory') {
          addMesh(cluster, buildGeometries.box, buildMaterials.concrete, 0, 0.006, 0, 0.052, 0.012, 0.038);
          addMesh(cluster, buildGeometries.box, buildMaterials.science, 0, 0.018, 0, 0.036, 0.018, 0.028);
          addMesh(cluster, buildGeometries.dome, buildMaterials.white, -0.008, 0.028, 0, 0.85, 0.65, 0.85);
          addMesh(cluster, buildGeometries.box, buildMaterials.glass, 0.013, 0.02, 0.014, 0.003, 0.012, 0.018);
          for (let i = 0; i < 4; i++) {
            const x = -0.021 + i * 0.014;
            addMesh(cluster, buildGeometries.cylinder, buildMaterials.metal, x, 0.012, -0.023, 0.8, 1.2, 0.8);
            addMesh(cluster, buildGeometries.sphere, buildMaterials.light, x, 0.02, -0.023, 0.002, 0.002, 0.002);
          }
          for (let i = 0; i < Math.min(6, count); i++) {
            const p = scatter(i);
            addMesh(cluster, buildGeometries.box, buildMaterials.white, p.x, 0.009, p.z, 0.012, 0.01, 0.01);
            addWindow(cluster, p.x, 0.012, p.z + 0.005);
          }
        } else if (region.itemId === 'observatory') {
          addMesh(cluster, buildGeometries.cylinder, buildMaterials.concrete, 0, 0.009, 0, 0.034, 0.012, 0.034);
          addMesh(cluster, buildGeometries.dome, buildMaterials.white, 0, 0.016, 0, 1.5, 1.15, 1.5);
          addMesh(cluster, buildGeometries.box, buildMaterials.roof, 0, 0.028, 0, 0.009, 0.0015, 0.022);
          const telescope = addMesh(cluster, buildGeometries.cylinder, buildMaterials.metal, 0.008, 0.03, -0.002, 1, 1.8, 1, 0, 0, -0.68);
          telescope.rotation.x = 0.42;
          addMesh(cluster, buildGeometries.dish, buildMaterials.white, 0.014, 0.034, -0.007, 0.8, 0.65, 0.8, 0.8, 0, 0.4);
          addMesh(cluster, buildGeometries.box, buildMaterials.glass, -0.018, 0.006, 0, 0.008, 0.009, 0.012);
        } else if (region.itemId === 'research-campus') {
          for (let i = 0; i < Math.min(7, Math.max(4, count)); i++) {
            const { x, z } = scatter(i, 7);
            const h = 0.014 + (i % 3) * 0.004;
            addMesh(cluster, buildGeometries.box, buildMaterials.white, x, h / 2 + 0.004, z, 0.016, h, 0.014);
            addMesh(cluster, buildGeometries.box, buildMaterials.roof, x, h + 0.003, z, 0.018, 0.002, 0.016);
            addWindow(cluster, x, h * 0.55, z + 0.0075, 0.009, 0.006);
            if (i % 2 === 0) addMesh(cluster, buildGeometries.dome, buildMaterials.science, x, h + 0.008, z, 0.55, 0.5, 0.55);
          }
          addMesh(cluster, buildGeometries.box, buildMaterials.glass, 0, 0.008, 0, 0.046, 0.005, 0.006);
          addMesh(cluster, buildGeometries.mast, buildMaterials.purple, 0.023, 0.024, -0.018);
          addSolarArray(cluster, -0.026, 0.018, 0.6);
        } else if (region.itemId === 'outpost') {
          addMesh(cluster, buildGeometries.cylinder, buildMaterials.concrete, 0, 0.006, 0, 0.05, 0.008, 0.04);
          addMesh(cluster, buildGeometries.cylinder, buildMaterials.white, 0, 0.015, 0, 0.022, 0.018, 0.022, 0, 0, Math.PI / 2);
          addMesh(cluster, buildGeometries.dome, buildMaterials.white, 0, 0.026, 0, 1.15, 0.8, 1.15);
          addMesh(cluster, buildGeometries.box, buildMaterials.glass, 0.019, 0.015, 0, 0.004, 0.012, 0.009);
          addMesh(cluster, buildGeometries.cylinder, buildMaterials.metal, -0.025, 0.012, 0, 0.7, 1.2, 0.7);
          addSolarArray(cluster, 0.03, 0.018, 0.8);
          addMesh(cluster, buildGeometries.mast, buildMaterials.purple, -0.02, 0.035, -0.02);
          addMesh(cluster, buildGeometries.dish, buildMaterials.white, -0.02, 0.044, -0.02, 0.8, 0.7, 0.8, 0.4, 0, 0);
        } else if (region.itemId === 'rover-base') {
          addMesh(cluster, buildGeometries.box, buildMaterials.concrete, 0, 0.007, 0, 0.054, 0.014, 0.04);
          addMesh(cluster, buildGeometries.box, buildMaterials.white, 0, 0.019, -0.006, 0.03, 0.018, 0.026);
          addMesh(cluster, buildGeometries.box, buildMaterials.roof, 0, 0.029, -0.006, 0.032, 0.003, 0.028);
          addMesh(cluster, buildGeometries.box, buildMaterials.glass, 0, 0.018, 0.0075, 0.02, 0.012, 0.001);
          for (let rover = 0; rover < Math.min(3, Math.max(1, Math.floor(count / 4))); rover++) {
            const x = -0.022 + rover * 0.022, z = 0.025;
            addMesh(cluster, buildGeometries.box, buildMaterials.metal, x, 0.011, z, 0.014, 0.006, 0.019);
            for (const side of [-1, 1]) for (const front of [-1, 1]) {
              addMesh(cluster, buildGeometries.wheel, buildMaterials.stone, x + side * 0.008, 0.008, z + front * 0.006, 0.72, 0.72, 0.72, 0, Math.PI / 2, 0);
            }
            addMesh(cluster, buildGeometries.mast, buildMaterials.light, x + 0.003, 0.022, z - 0.004);
            addMesh(cluster, buildGeometries.box, buildMaterials.panel, x - 0.009, 0.014, z, 0.009, 0.0015, 0.008);
          }
        } else if (region.itemId === 'orbital-relay') {
          addMesh(cluster, buildGeometries.box, buildMaterials.concrete, 0, 0.005, 0, 0.032, 0.01, 0.028);
          addMesh(cluster, buildGeometries.mast, buildMaterials.metal, 0, 0.026, 0, 0.8, 1.65, 0.8);
          addMesh(cluster, buildGeometries.dish, buildMaterials.white, 0.008, 0.039, 0, 1.4, 1.1, 1.4, 0.45, 0, 0.25);
          addMesh(cluster, buildGeometries.mast, buildMaterials.light, 0.008, 0.047, 0, 0.35, 0.55, 0.35);
          addSolarArray(cluster, -0.022, 0.002, 0.72, 0.15);
          addSolarArray(cluster, 0.022, 0.002, 0.72, -0.15);
          addMesh(cluster, buildGeometries.box, buildMaterials.panel, 0, 0.02, 0.018, 0.018, 0.002, 0.012, 0.2);
        }
        const pickTarget = new THREE.Mesh(buildGeometries.pickTarget, buildMaterials.pickTarget);
        pickTarget.position.set(0, 0.03, 0);
        pickTarget.userData.buildId = region.id;
        cluster.add(pickTarget);
        regionPickMeshes.push(pickTarget);
        cluster.scale.setScalar(1 + Math.min(0.45, (region.units - 1) * 0.018));
      return {
        signature: JSON.stringify([region.category, region.itemId, region.position, region.units, region.radius]),
        group: cluster,
        disposables: regionDisposables,
        pickMeshes: regionPickMeshes,
      };
    };
    const renderBuilds = () => {
      buildRenderToken += 1;
      synergyAnimators.length = 0;
      forestLodGroups.length = 0;
      buildsRoot.clear();
      buildMeshes.length = 0;
      buildDisposables.splice(0).forEach((resource) => resource.dispose());
      const { renderBuildRegion, regionGroups, disposeRegion } = getBuildResourceBundle();
      const desiredRegions = new Map(buildsRef.current.map((region) => [region.id, region] as const));
      for (const [regionId, cached] of regionGroups) {
        if (!desiredRegions.has(regionId)) {
          disposeRegion(cached);
          regionGroups.delete(regionId);
        }
      }
      for (const region of buildsRef.current) {
        const signature = JSON.stringify([region.category, region.itemId, region.position, region.units, region.radius]);
        const cached = regionGroups.get(region.id);
        if (cached && cached.signature === signature) {
          buildsRoot.add(cached.group);
          continue;
        }
        if (cached) disposeRegion(cached);
        const rendered = renderBuildRegion(region);
        regionGroups.set(region.id, rendered);
        buildsRoot.add(rendered.group);
      }
      // Six deterministic, low-draw-call synergy scenes appear only while their
      // matching structure pairs are within the same angular neighborhood.
      const activeSynergies = findActiveSynergies(buildsRef.current);
      const effectMaterial = (color: number, emissive = color) => new THREE.MeshStandardMaterial({
        color, emissive, emissiveIntensity: 0.75, roughness: 0.5, metalness: 0.12,
      });
      for (const synergy of activeSynergies) {
        const upDir = new THREE.Vector3(...synergy.midpoint).normalize();
        const effect = new THREE.Group();
        effect.position.copy(upDir).multiplyScalar(1.012);
        effect.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), upDir);
        buildsRoot.add(effect);
        const green = effectMaterial(0x76c96a, 0x2e8f4b);
        const gold = effectMaterial(0xffc86b, 0xb87525);
        const cyan = effectMaterial(0x7bd9e8, 0x268da8);
        const purple = effectMaterial(0xa995f5, 0x6245bb);
        const dark = effectMaterial(0x40536a, 0x24384d);
        buildDisposables.push(green, gold, cyan, purple, dark);
        const addEffectMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, sx=1, sy=1, sz=1) => {
          buildDisposables.push(geometry);
          const mesh = new THREE.Mesh(geometry, material);
          mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); effect.add(mesh);
          return mesh;
        };
        if (synergy.id === 'forest-birds') {
          // Small but recognizable birds: body, head, beak, tail and two articulated wings.
          const eyeMat = new THREE.MeshBasicMaterial({ color: 0x17221b });
          buildDisposables.push(eyeMat);
          for (let bird = 0; bird < 2; bird++) {
            const flock = new THREE.Group();
            flock.position.set((bird - 0.5) * 0.025, 0.035 + bird * 0.008, 0.004);
            effect.add(flock);
            const bodyGeo = new THREE.SphereGeometry(0.0045, lowPower ? 6 : 10, lowPower ? 5 : 8);
            const headGeo = new THREE.SphereGeometry(0.0028, 8, 6);
            const beakGeo = new THREE.ConeGeometry(0.0014, 0.004, 5);
            const tailGeo = new THREE.ConeGeometry(0.0018, 0.006, 5);
            const eyeGeo = new THREE.SphereGeometry(0.00055, 6, 4);
            const wingShape = new THREE.Shape();
            wingShape.moveTo(0, 0);
            wingShape.quadraticCurveTo(0.004, 0.005, 0.012, 0.002);
            wingShape.quadraticCurveTo(0.008, -0.002, 0.001, -0.001);
            wingShape.closePath();
            const wingGeo = new THREE.ShapeGeometry(wingShape);
            buildDisposables.push(bodyGeo, headGeo, beakGeo, tailGeo, eyeGeo, wingGeo);
            const body = new THREE.Mesh(bodyGeo, green);
            body.scale.set(1.25, 0.7, 0.8);
            flock.add(body);
            const head = new THREE.Mesh(headGeo, gold);
            head.position.set(0.0048, 0.002, 0);
            flock.add(head);
            const beak = new THREE.Mesh(beakGeo, gold);
            beak.position.set(0.008, 0.0017, 0);
            beak.rotation.z = -Math.PI / 2;
            flock.add(beak);
            const tail = new THREE.Mesh(tailGeo, green);
            tail.position.set(-0.006, 0.001, 0);
            tail.rotation.z = Math.PI / 2;
            flock.add(tail);
            for (const side of [-1, 1]) {
              const eye = new THREE.Mesh(eyeGeo, eyeMat);
              eye.position.set(0.0052, 0.0028, side * 0.00225);
              flock.add(eye);
            }
            const leftWing = new THREE.Group(), rightWing = new THREE.Group();
            leftWing.position.set(-0.001, 0.001, -0.0015);
            rightWing.position.set(-0.001, 0.001, 0.0015);
            const left = new THREE.Mesh(wingGeo, gold), right = new THREE.Mesh(wingGeo, gold);
            right.rotation.y = Math.PI;
            leftWing.add(left); rightWing.add(right);
            flock.add(leftWing, rightWing);
            synergyAnimators.push((time) => {
              const flap = Math.sin(time * 11 + bird) * 0.82;
              leftWing.rotation.x = flap;
              rightWing.rotation.x = -flap;
              flock.position.y = 0.035 + bird * 0.008 + Math.sin(time * 2.3 + bird) * 0.002;
            });
          }
        } else if (synergy.id === 'orchard-market') {
          addEffectMesh(new THREE.BoxGeometry(0.03,0.002,0.018), gold, 0,0.012,0);
          addEffectMesh(new THREE.BoxGeometry(0.034,0.002,0.02), green, 0,0.023,0,1,1,1);
          for(let i=0;i<5;i++) addEffectMesh(new THREE.SphereGeometry(0.0028,8,6), i%2?green:gold, (i-2)*0.006,0.008,0.003);
        } else if (synergy.id === 'city-lights') {
          for(let i=0;i<6;i++){const lamp=addEffectMesh(new THREE.SphereGeometry(0.0028,8,6),gold,Math.cos(i*Math.PI/3)*0.018,0.014,Math.sin(i*Math.PI/3)*0.012);synergyAnimators.push(time=>{(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity=0.45+0.55*(0.5+0.5*Math.sin(time*3+i));});}
        } else if (synergy.id === 'research-drone') {
          const drone=addEffectMesh(new THREE.SphereGeometry(0.006,10,8),cyan,0,0.03,0,1.4,0.55,1);
          for(let i=0;i<4;i++){const a=i*Math.PI/2;addEffectMesh(new THREE.BoxGeometry(0.015,0.001,0.001),purple,Math.cos(a)*0.009,0.03,Math.sin(a)*0.009,1,1,1);}
          synergyAnimators.push(time=>{drone.rotation.y=time*3;effect.position.copy(upDir).multiplyScalar(1.012+Math.sin(time*2)*0.002);});
        } else if (synergy.id === 'sky-beam') {
          const beam=addEffectMesh(new THREE.CylinderGeometry(0.0012,0.003,0.085,lowPower?5:8),cyan,0,0.052,0,1,1,1);
          beam.material=cyan; (beam.material as THREE.MeshStandardMaterial).transparent=true;(beam.material as THREE.MeshStandardMaterial).opacity=0.72;
          synergyAnimators.push(time=>{beam.scale.x=beam.scale.z=0.8+0.2*Math.sin(time*2.1);});
        } else if (synergy.id === 'rover-patrol') {
          addEffectMesh(new THREE.BoxGeometry(0.024,0.006,0.014),dark,0,0.009,0);
          addEffectMesh(new THREE.BoxGeometry(0.012,0.004,0.012),cyan,0,0.014,0);
          for(const x of [-0.009,0.009]) for(const z of [-0.008,0.008]) addEffectMesh(new THREE.CylinderGeometry(0.002,0.002,0.002,8),dark,x,0.004,z,1,1,1);
          synergyAnimators.push(time=>{effect.rotation.y=Math.sin(time*0.45)*0.15;});
        }
      }

      // Settler homes are anchored to their recorded dry-land positions.
      const livingSettlers = Object.values(settlersRef.current ?? {}).filter((entry): entry is PlanetSettler => !!entry);
      for (const settler of livingSettlers) {
        const direction = new THREE.Vector3(...settler.homePosition).normalize();
        const home = new THREE.Group(); home.position.copy(direction).multiplyScalar(1.009);
        home.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction); buildsRoot.add(home);
        const color = settler.groupId === 'forest-guardians' ? 0x7dbd62 : settler.groupId === 'star-readers' ? 0x91a9e8 : 0xd9a56c;
        const homeMat = effectMaterial(color, color);
        const roofMat = effectMaterial(0x574b43, 0x30251f);
        buildDisposables.push(homeMat,roofMat);
        const houseGeo=new THREE.BoxGeometry(0.025,0.014,0.02), roofGeo=new THREE.ConeGeometry(0.019,0.012,4), porchGeo=new THREE.BoxGeometry(0.008,0.005,0.006);
        buildDisposables.push(houseGeo,roofGeo,porchGeo);
        const house = new THREE.Mesh(houseGeo,homeMat); house.position.y=0.008; home.add(house);
        const roof = new THREE.Mesh(roofGeo,roofMat); roof.position.y=0.021; roof.rotation.y=Math.PI/4; home.add(roof);
        const porch = new THREE.Mesh(porchGeo,homeMat); porch.position.set(0,0.004,0.013);home.add(porch);
      }

      // The Star Tree is a shared 3D landmark, with luminous fruits tied to lesson progress.
      const living = livingSettlers;
      const guardians = living.find(entry=>entry.groupId==='forest-guardians');
      const readers = living.find(entry=>entry.groupId==='star-readers');
      if (starTreeRef.current && guardians && readers) {
        const midpointSeed: PlanetSeed = [
          guardians.homePosition[0]+readers.homePosition[0],
          guardians.homePosition[1]+readers.homePosition[1],
          guardians.homePosition[2]+readers.homePosition[2],
        ];
        const midpointLength = Math.hypot(...midpointSeed) || 1;
        const normalizedMidpoint: PlanetSeed = midpointSeed.map(value => value / midpointLength) as PlanetSeed;
        const safeTreePosition = isLandPosition(normalizedMidpoint) ? normalizedMidpoint : guardians.homePosition;
        const mid = new THREE.Vector3(...safeTreePosition).normalize();
        const tree = new THREE.Group();tree.position.copy(mid).multiplyScalar(1.014);
        tree.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),mid);buildsRoot.add(tree);
        const trunkMat=effectMaterial(0x725035,0x392313), crownMat=effectMaterial(0x4c9b68,0x225a39), fruitMat=new THREE.MeshStandardMaterial({color:0xffdf75,emissive:0xffb52e,emissiveIntensity:2.6,roughness:0.25});
        buildDisposables.push(trunkMat,crownMat,fruitMat);
        const trunkGeo=new THREE.CylinderGeometry(0.003,0.005,0.055,8);buildDisposables.push(trunkGeo);
        const trunk=new THREE.Mesh(trunkGeo,trunkMat);trunk.position.y=0.027;tree.add(trunk);
        for(let b=0;b<5;b++){const branchGeo=new THREE.CylinderGeometry(0.0012,0.002,0.024,6);buildDisposables.push(branchGeo);const branch=new THREE.Mesh(branchGeo,trunkMat);branch.position.set(Math.cos(b*1.256)*0.009,0.047,Math.sin(b*1.256)*0.009);branch.rotation.z=(b-2)*0.16;tree.add(branch);}
        const crownGeo=new THREE.IcosahedronGeometry(0.024,lowPower?1:2);buildDisposables.push(crownGeo);const crown=new THREE.Mesh(crownGeo,crownMat);crown.position.y=0.063;tree.add(crown);
        const fruitCount=Math.max(0,Math.min(24,starTreeRef.current.fruitCount));
        for(let i=0;i<fruitCount;i++){const a=i*2.399963;const y=0.047+(i%4)*0.009;const fruitGeo=new THREE.SphereGeometry(0.0028,8,6);buildDisposables.push(fruitGeo);const fruit=new THREE.Mesh(fruitGeo,fruitMat);fruit.position.set(Math.cos(a)*0.018,y,Math.sin(a)*0.018);tree.add(fruit);}
        const roadGeo=new THREE.BufferGeometry();
        const startRoad=new THREE.Vector3(...guardians.homePosition).normalize().multiplyScalar(1.014);
        const endRoad=new THREE.Vector3(...readers.homePosition).normalize().multiplyScalar(1.014);
        const controlRoad=mid.clone().multiplyScalar(1.028);
        const roadCurve=new THREE.QuadraticBezierCurve3(startRoad,controlRoad,endRoad);
        roadGeo.setFromPoints(roadCurve.getPoints(lowPower?8:18));
        const roadMat=new THREE.LineBasicMaterial({color:0xc8b58a,transparent:true,opacity:0.82});
        const road=new THREE.Line(roadGeo,roadMat);buildsRoot.add(road);buildDisposables.push(roadGeo,roadMat);
        const elapsedSince=Date.now()-Date.parse(starTreeRef.current.celebratedAt);
        if(Number.isFinite(elapsedSince)&&elapsedSince>=0&&elapsedSince<4500){const haloGeo=new THREE.TorusGeometry(0.035,0.0012,6,32);const haloMat=new THREE.MeshBasicMaterial({color:0xffdc83,transparent:true,opacity:0.8});const halo=new THREE.Mesh(haloGeo,haloMat);halo.rotation.x=Math.PI/2;tree.add(halo);buildDisposables.push(haloGeo,haloMat);synergyAnimators.push(time=>{halo.rotation.z=time*0.9;});}
      }
    };
    buildsUpdateRef.current = renderBuilds;
    renderBuilds();

    /* ---------- کنترل‌ها ---------- */

    let controls: OrbitControls | null = null;
    let interactionActive = false;
    let controlsDampingActive = false;
    let interactionStartedAt = 0;
    let interactionPending = false;
    if (variant === 'explorer') {
      controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = lowPower ? 0.065 : 0.045;
      controls.enablePan = false;
      controls.rotateSpeed = 1;
      controls.zoomSpeed = 0.72;
      controls.minDistance = 2.2;
      controls.maxDistance = 12;
      controls.target.set(0, 0, 0);
      controls.addEventListener('start', () => {
        interactionActive = true;
        interactionStartedAt = performance.now();
        interactionPending = true;
      });
      controls.addEventListener('end', () => { interactionActive = false; });
    }

    // انتخاب سازه با لمس/کلیک در حالت کاوش
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downT = 0;
    const onExplorerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
      downT = performance.now();
    };
    const onExplorerUp = (ev: PointerEvent) => {
      if (variant !== 'explorer') return;
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 7 || performance.now() - downT > 500) return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (placementRef.current && placeRef.current) {
        const hit = raycaster.intersectObject(surface, false)[0];
        if (hit) {
          const local = world.worldToLocal(hit.point.clone()).normalize();
          placeRef.current([local.x, local.y, local.z]);
        }
        return;
      }
      const visibleSurfaceHit = raycaster.intersectObject(surface, false)[0];
      if (buildMeshes.length > 0 && pickBuildRef.current) {
        const buildHit = raycaster.intersectObjects(buildMeshes, false)[0];
        const buildId = buildHit?.object.userData.buildId as string | undefined;
        if (buildId && (!visibleSurfaceHit || buildHit.distance <= visibleSurfaceHit.distance + 0.015)) {
          pickBuildRef.current(buildId);
          return;
        }
      }
      if (!structureMeshes.length || !pickRef.current) return;
      const hits = raycaster.intersectObjects(structureMeshes, false);
      const branch = hits[0]?.object.userData.branch as BranchId | undefined;
      if (branch) pickRef.current(branch);
    };
    if (variant === 'explorer') {
      canvas.addEventListener('pointerdown', onExplorerDown);
      canvas.addEventListener('pointerup', onExplorerUp);
    }

    // Home: only drags that begin on the globe rotate it. Page scrolling stays browser-native.
    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let gestureAxis: 'pending' | 'horizontal' | 'vertical' = 'pending';
    let lastX = 0;
    let lastY = 0;
    let yaw = 0;
    let pitch = 0;
    let velYaw = 0;
    let velPitch = 0;
    let pinchStartDist = 1;
    let pinchStartZoom = 1;
    let zoomTarget = 1;
    let zoomCurrent = 1;
    let lastInteraction = 0;
    let autoBlend = 1;

    const pointerDist = () => {
      const pts = [...pointers.values()];
      if (pts.length < 2) return 1;
      return Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (variant !== 'home' || !rotateHitArea) return;
      interactionStartedAt = performance.now();
      interactionPending = true;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      gestureAxis = 'pending';
      interactionActive = true;
      if (pointers.size === 1) {
        dragging = true;
        lastX = ev.clientX;
        lastY = ev.clientY;
        velYaw = 0;
        velPitch = 0;
      } else if (pointers.size === 2) {
        dragging = false;
        pinchStartDist = pointerDist();
        pinchStartZoom = zoomTarget;
      }
      lastInteraction = clock.elapsedTime;
      lastFrameAt = 0;
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (variant !== 'home' || !pointers.has(ev.pointerId)) return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 1 && gestureAxis === 'pending') {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        if (Math.hypot(dx, dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.12) {
          gestureAxis = 'vertical';
        } else {
          gestureAxis = 'horizontal';
        }
        try { rotateHitArea?.setPointerCapture(ev.pointerId); } catch { /* optional */ }
      }
      if ((gestureAxis === 'horizontal' || gestureAxis === 'vertical') && pointers.size === 1 && dragging) {
        ev.preventDefault();
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        lastX = ev.clientX;
        lastY = ev.clientY;
        if (gestureAxis === 'horizontal') {
          yaw += dx * 0.006;
          velYaw = dx * 0.006;
        } else {
          // The globe follows the finger: swipe up moves the surface upward, and vice versa.
          pitch = clamp(pitch + dy * 0.007, -1.32, 1.32);
          velPitch = dy * 0.006;
        }
      } else if (pointers.size === 2) {
        zoomTarget = clamp((pinchStartZoom * pinchStartDist) / pointerDist(), 0.64, 1.18);
      }
      lastInteraction = clock.elapsedTime;
      lastFrameAt = 0;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (variant !== 'home') return;
      pointers.delete(ev.pointerId);
      if (pointers.size === 0) {
        dragging = false;
        interactionActive = false;
        gestureAxis = 'pending';
      } else if (pointers.size === 1) {
        const rest = [...pointers.values()][0];
        lastX = rest.x;
        lastY = rest.y;
        dragging = true;
        velYaw = 0;
        velPitch = 0;
      }
      lastInteraction = clock.elapsedTime;
      lastFrameAt = 0;
    };

    const onWheel = (ev: WheelEvent) => {
      if (variant !== 'home') return;
      ev.preventDefault();
      zoomTarget = clamp(zoomTarget * Math.exp(ev.deltaY * 0.001), 0.64, 1.18);
      lastInteraction = clock.elapsedTime;
      lastFrameAt = 0;
    };

    if (variant === 'home' && rotateHitArea) {
      rotateHitArea.addEventListener('pointerdown', onPointerDown, { passive: false });
      rotateHitArea.addEventListener('pointermove', onPointerMove, { passive: false });
      rotateHitArea.addEventListener('pointerup', onPointerUp);
      rotateHitArea.addEventListener('pointercancel', onPointerUp);
      rotateHitArea.addEventListener('wheel', onWheel, { passive: false });
    }

    /* ---------- اندازه ---------- */

    let baseDist = 5.4;
    let firstResize = true;
    let lastWidth = 0;
    let lastHeight = 0;
    let lastDpr = 0;
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
      if (w === lastWidth && h === lastHeight && dpr === lastDpr && !firstResize) return;
      lastWidth = w;
      lastHeight = h;
      lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (variant === 'home') {
        baseDist = 5.4 + Math.max(0, 1.05 - camera.aspect) * 2.2;
        camera.position.z = baseDist * zoomCurrent;
      } else {
        // سیاره باید کامل در قاب جا شود؛ در حالت عمودی دوربین عقب‌تر می‌رود
        // The former 2.67 fit left the globe at roughly 60% of a portrait viewport.
        // 2.13 targets about 75% width while retaining a full-planet safety margin.
        const fit = 2.13 / (Math.tan(THREE.MathUtils.degToRad(18)) * Math.min(1, camera.aspect));
        const fitDist = Math.max(4.1, fit);
        if (controls) {
          controls.minDistance = fitDist * 0.82;
          controls.maxDistance = fitDist * 1.9;
        }
        if (firstResize || camera.position.length() < fitDist * 0.99) {
          camera.position.set(0, 0, fitDist);
        }
        firstResize = false;
      }
      camera.updateProjectionMatrix();
      starMat.uniforms.uPixelRatio.value = dpr;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    window.addEventListener('resize', resize);
    const resizeFrame = requestAnimationFrame(resize);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let observedDiscoveryKey = discoveryKeyRef.current;
    let discoveryZoomRemaining = 0;
    let discoveryZoomOriginal = 0;
    let evo = clamp01(evoRef.current);
    let raf = 0;
    let firstHomeFrameSent = false;
    let firstSceneMetricSent = false;

    // Barren worlds use a muted mineral/rust halo, not an Earth-like blue glow.
    const glowLow = new THREE.Color(0.34, 0.16, 0.09);
    const glowMid = new THREE.Color(0.55, 0.25, 0.12);
    const glowHigh = new THREE.Color(0.72, 0.43, 0.2);
    const glowColor = new THREE.Color();

    // Keep interaction responsive at display refresh rates; ease idle rendering to save battery.
    const idleFrameInterval = lowPower ? 1000 / 18 : 1000 / 24;
    const activeFrameInterval = lowPower ? 1000 / 30 : 1000 / 40;
    let inView = false;
    let lastFrameAt = 0;
    let scrollingUntil = 0;
    const diagnosticsEnabled = isPerformanceDiagnosticsEnabled();
    let diagnosticWindowStart = 0;
    let diagnosticFrames = 0;
    let diagnosticFrameTotal = 0;
    const onPageScroll = () => { scrollingUntil = performance.now() + 180; };
    if (variant === 'home') window.addEventListener('scroll', onPageScroll, { passive: true });

    const animate = (now: number) => {
      if (document.hidden || !inView) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(animate);
      const scrolling = variant === 'home' && now < scrollingUntil;
      const frameInterval = scrolling ? 1000 / 10 : (interactionActive || controlsDampingActive) ? activeFrameInterval : idleFrameInterval;
      if (now - lastFrameAt < frameInterval) return;
      lastFrameAt = now;
      const frameStartedAt = diagnosticsEnabled ? performance.now() : 0;
      const dt = Math.min(clock.getDelta(), 0.05);
      const motion = motionScaleRef.current;
      const nextDiscoveryKey = discoveryKeyRef.current;
      if (variant === 'explorer' && nextDiscoveryKey && nextDiscoveryKey !== observedDiscoveryKey) {
        observedDiscoveryKey = nextDiscoveryKey;
        discoveryZoomOriginal = controls?.getDistance() ?? camera.position.length();
        discoveryZoomRemaining = 2.2;
      }
      if (variant === 'explorer' && controls && discoveryZoomRemaining > 0) {
        const zoomIn = discoveryZoomRemaining > 1.1;
        const targetDistance = zoomIn ? Math.max(2.75, discoveryZoomOriginal * 0.78) : discoveryZoomOriginal;
        const nextDistance = THREE.MathUtils.damp(controls.getDistance(), targetDistance, 3.8, dt * Math.max(0.25, motion));
        camera.position.setLength(nextDistance);
        controls.update();
        discoveryZoomRemaining = Math.max(0, discoveryZoomRemaining - dt * Math.max(0.25, motion));
      }
      elapsed += dt * motion;

      const target = clamp01(evoRef.current);
      evo += (target - evo) * Math.min(1, dt * 1.4);
      uTime.value = elapsed;
      grassWindTime.value = elapsed;
      uProgress.value = evo;
      // Use richer micro-detail while idle, then lower shader sampling during rotation
      // so the higher-resolution terrain does not make touch interaction feel heavy.
      surfaceMat.uniforms.uTextureResolution.value = lowPower
        ? (interactionActive ? 1536 : 2048)
        : (interactionActive ? 2048 : 2560);
      synergyAnimators.forEach((animateEffect) => animateEffect(elapsed));
      const distantForest = camera.position.length() > (lowPower ? 3.8 : 4.8);
      for (const lod of forestLodGroups) {
        if (lod.modelGroup.userData.ready) {
          lod.modelGroup.visible = !distantForest;
          lod.treeTrunks.visible = distantForest;
          lod.highCanopy.visible = false;
          lod.highLimbs.visible = false;
          lod.lowCanopy.visible = distantForest;
        } else {
          lod.highCanopy.visible = !distantForest;
          lod.highLimbs.visible = !distantForest;
          lod.lowCanopy.visible = distantForest;
        }
      }
      const preview = previewRef.current;
      if (preview) {
        const previewNormal = new THREE.Vector3(preview[0], preview[1], preview[2]).normalize();
        previewMarker.position.copy(previewNormal).multiplyScalar(1.028);
        previewMarkerMaterial.color.setHex(previewValidRef.current ? 0x35df8b : 0xff5268);
        previewMarker.visible = true;
        placementGuide.position.copy(previewNormal).multiplyScalar(1.029);
        placementGuide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), previewNormal);
        placementGuideMaterial.color.setHex(previewValidRef.current ? 0x35df8b : 0xff5268);
        placementGuide.visible = true;
      } else {
        previewMarker.visible = false;
        placementGuide.visible = false;
      }

      // Keep terrain and every placed structure in the same rotating coordinate frame.
      // Independent surface rotation would make anchored builds appear to slide.
      clouds.rotation.y += dt * 0.055 * motion;
      dust.rotation.y -= dt * 0.045 * motion;
      dust.rotation.x = Math.sin(elapsed * 0.15) * 0.12;
      stars.rotation.y = elapsed * 0.004;

      if (variant === 'home') {
        // inertia + بازگشت نرم به چرخش خودکار وقتی دست نمی‌زنی
        if (!dragging && pointers.size === 0) {
          const inertiaStep = dt * 60;
          yaw += velYaw * inertiaStep;
          pitch = clamp(pitch + velPitch * inertiaStep, -1.32, 1.32);
          const inertiaDamping = Math.pow(0.93, inertiaStep);
          velYaw *= inertiaDamping;
          velPitch *= inertiaDamping;
          const idle = elapsed - lastInteraction > 1.6;
          autoBlend = clamp(autoBlend + (idle ? dt * 1.1 : -dt * 3), 0, 1);
        } else {
          autoBlend = 0;
        }
        yaw += dt * 0.1 * autoBlend * motion;
        world.rotation.y = yaw;
        world.rotation.x = pitch;

        zoomCurrent += (zoomTarget - zoomCurrent) * Math.min(1, dt * 6);
        camera.position.z = baseDist * zoomCurrent;
      } else {
        const focus = focusRef.current;
        const focusDir = focus ? branchDirs[focus] : undefined;
        if (focusDir) {
          // چرخش نرم سیاره تا سازه‌های شاخهٔ انتخاب‌شده روبه‌روی دوربین بیایند
          const targetAngle = Math.atan2(focusDir.x, focusDir.z);
          let delta = targetAngle - world.rotation.y;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          if (Math.abs(delta) > 0.008) world.rotation.y += delta * Math.min(1, dt * 2.4);
        } else {
          world.rotation.y += dt * 0.06 * motion;
        }
        if (controls) controlsDampingActive = controls.update();
      }

      // نفس آرام در درخشش و هالهٔ سیاره
      const breath = 0.9 + 0.1 * Math.sin(elapsed * 0.7);
      glowMat.opacity = (0.15 + 0.27 * evo) * breath;
      glow.scale.setScalar(3.2 + 0.18 * Math.sin(elapsed * 0.55) + 0.35 * evo);
      if (evo < 0.6) glowColor.copy(glowLow).lerp(glowMid, evo / 0.6);
      else glowColor.copy(glowMid).lerp(glowHigh, (evo - 0.6) / 0.4);
      glowMat.color.copy(glowColor);

      // شهاب گاهی از پس‌زمینه رد می‌شود
      if (!meteorState.active && elapsed > meteorState.nextAt) {
        meteorState.active = true;
        meteorState.t0 = elapsed;
        meteorState.dur = 0.75 + Math.random() * 0.5;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const sx = (Math.random() * 2 - 1) * 3.2;
        const sy = 1.2 + Math.random() * 2.6;
        meteorState.start.set(sx, sy, -9);
        meteorState.end.set(sx - dir * (2.2 + Math.random() * 1.6), sy - (1.1 + Math.random() * 0.9), -9);
        const dx = meteorState.end.x - meteorState.start.x;
        const dy = meteorState.end.y - meteorState.start.y;
        meteorMat.rotation = Math.atan2(dy, dx);
      }
      if (meteorState.active) {
        const t = (elapsed - meteorState.t0) / meteorState.dur;
        if (t >= 1) {
          meteorState.active = false;
          meteorMat.opacity = 0;
          meteorState.nextAt = elapsed + 6 + Math.random() * 8;
        } else {
          meteor.position.lerpVectors(meteorState.start, meteorState.end, t);
          meteorMat.opacity = Math.sin(Math.PI * t) * 0.9;
        }
      }

      try {
        renderer.render(scene, camera);
        if (interactionPending) {
          interactionPending = false;
          recordPlanetInteraction(variant, performance.now() - interactionStartedAt);
        }
        if (variant === 'home' && !firstHomeFrameSent) {
          firstHomeFrameSent = true;
          window.dispatchEvent(new Event('oryth:planet-frame-ready'));
        }
        if (diagnosticsEnabled) {
          if (!firstSceneMetricSent) {
            firstSceneMetricSent = true;
            recordPlanetScene(variant, performance.now() - sceneBuildStartedAt);
          }
          const frameMs = performance.now() - frameStartedAt;
          diagnosticFrames += 1;
          diagnosticFrameTotal += frameMs;
          const sampleNow = performance.now();
          if (!diagnosticWindowStart) diagnosticWindowStart = sampleNow;
          if (sampleNow - diagnosticWindowStart >= 2000) {
            const windowMs = sampleNow - diagnosticWindowStart;
            let sceneObjects = 0;
            scene.traverse(() => { sceneObjects += 1; });
            const estimatedResourceBytes = estimateSceneResourceBytes(scene);
            recordPlanetFrame(
              variant,
              diagnosticFrameTotal / Math.max(1, diagnosticFrames),
              diagnosticFrames * 1000 / windowMs,
              renderer.info.render.calls,
              renderer.info.render.triangles,
              renderer.info.memory.geometries,
              renderer.info.memory.textures,
              sceneObjects,
              estimatedResourceBytes,
            );
            diagnosticWindowStart = sampleNow;
            diagnosticFrames = 0;
            diagnosticFrameTotal = 0;
          }
        }
      } catch {
        cancelAnimationFrame(raf);
        setFailed(true);
        scheduleRendererRetry();
      }
    };
    const startAnimation = () => {
      if (!raf && !document.hidden && inView) {
        clock.getDelta();
        lastFrameAt = 0;
        raf = requestAnimationFrame(animate);
      }
    };
    const stopAnimation = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            inView = entries[0]?.isIntersecting ?? false;
            if (inView) startAnimation();
            else stopAnimation();
          }, { rootMargin: variant === 'home' ? '80px 0px' : '0px' })
        : null;
    if (!visibilityObserver) inView = true;
    visibilityObserver?.observe(host);
    const onDocumentVisibility = () => {
      if (document.hidden) stopAnimation();
      else startAnimation();
    };
    document.addEventListener('visibilitychange', onDocumentVisibility);
    startAnimation();

    return () => {
      effectDisposed = true;
      stopAnimation();
      cancelAnimationFrame(resizeFrame);
      visibilityObserver?.disconnect();
      document.removeEventListener('visibilitychange', onDocumentVisibility);
      if (variant === 'home') window.removeEventListener('scroll', onPageScroll);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      buildsUpdateRef.current = null;
      structureUpdateRef.current = null;
      ro.disconnect();
      window.removeEventListener('resize', resize);
      if (variant === 'home') {
        rotateHitArea?.removeEventListener('pointerdown', onPointerDown);
        rotateHitArea?.removeEventListener('pointermove', onPointerMove);
        rotateHitArea?.removeEventListener('pointerup', onPointerUp);
        rotateHitArea?.removeEventListener('pointercancel', onPointerUp);
        rotateHitArea?.removeEventListener('wheel', onWheel);
        rotateHitArea?.remove();
      }
      if (variant === 'explorer') {
        canvas.removeEventListener('pointerdown', onExplorerDown);
        canvas.removeEventListener('pointerup', onExplorerUp);
      }
      buildSceneDisposed = true;
      buildRenderToken += 1;
      for (const d of structureDisposables) d.dispose();
      for (const d of buildDisposables) d.dispose();
      controls?.dispose();
      scene.clear();
      previewMarkerGeometry.dispose();
      previewMarkerMaterial.dispose();
      placementGuideGeometry.dispose();
      placementGuideMaterial.dispose();
      surfaceGeo.dispose();
      surfaceMat.dispose();
      surfaceTexture.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      auroraGeo.dispose();
      auroraMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      glowTex.dispose();
      glowMat.dispose();
      meteorTex.dispose();
      meteorMat.dispose();
      nebulaTexA.dispose();
      nebulaTexB.dispose();
      nebulaTexC.dispose();
      for (const m of nebulaMats) m.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, quality, seedKey, retryTick]);

  useEffect(() => {
    buildsRef.current = builds;
    settlersRef.current = settlers;
    starTreeRef.current = starTree;
    buildsUpdateRef.current?.();
  }, [builds, settlers, starTree]);

  return (
    <div
      ref={hostRef}
      className={
        failed
          ? `planet-stage planet-stage-${variant} planet-failed`
          : `planet-stage planet-stage-${variant}`
      }
      aria-hidden="true"
    />
  );
}