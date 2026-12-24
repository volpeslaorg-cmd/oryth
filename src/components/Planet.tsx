import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface PlanetProps {
  /** پیشرفت کلی سیاره از ۰ تا ۱ (روی رنگ، درخشش، ابر، شفق و چراغ‌های شب اثر می‌گذارد). */
  evolution: number;
  /** خانه: کوچک با چرخش و بزرگ‌نمایی لمسی؛ کاوش: بزرگ با کنترل چرخش. */
  variant?: 'home' | 'explorer';
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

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
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 p = normalize(vObj);
  float cont = fbm4(p * 2.05 + vec3(1.7, 4.2, 8.1));
  float detail = fbm3(p * 5.2 + vec3(7.0, 2.0, 5.0));
  float h = cont * 0.84 + detail * 0.16;

  float land = smoothstep(0.5, 0.57, h);
  float coast = smoothstep(0.465, 0.515, h) * (1.0 - land);

  // اقیانوس: از آبی عمیق تا فیروزه‌ای کم‌عمق با پیشرفت سیاره
  float deep = smoothstep(0.2, 0.55, h);
  vec3 oceanDeep = mix(vec3(0.004, 0.022, 0.09), vec3(0.012, 0.1, 0.34), deep);
  vec3 ocean = mix(oceanDeep, vec3(0.04, 0.36, 0.5), coast * (0.35 + 0.4 * uProgress));
  ocean = mix(ocean, vec3(0.03, 0.3, 0.46), uProgress * 0.35 * deep);

  // خشکی: از سنگ بی‌جان تا جنگل‌های سبز و کوه‌های برفی
  vec3 barren = mix(vec3(0.2, 0.17, 0.16), vec3(0.36, 0.29, 0.24), detail);
  vec3 moss = mix(vec3(0.07, 0.19, 0.15), vec3(0.14, 0.38, 0.22), detail);
  vec3 lush = mix(vec3(0.08, 0.4, 0.18), vec3(0.32, 0.56, 0.24), detail * 1.4);
  vec3 landCol = mix(barren, moss, smoothstep(0.05, 0.5, uProgress));
  landCol = mix(landCol, lush, smoothstep(0.4, 0.9, uProgress));
  float band = smoothstep(0.12, 0.3, abs(p.y)) * (1.0 - smoothstep(0.45, 0.62, abs(p.y)));
  landCol = mix(landCol, vec3(0.5, 0.4, 0.26), band * 0.24 * uProgress);

  float mountain = smoothstep(0.6, 0.72, h) * land;
  landCol = mix(landCol, vec3(0.42, 0.38, 0.35), mountain * 0.55);
  float snow = smoothstep(0.72, 0.84, h) * land * (0.35 + 0.65 * uProgress);
  landCol = mix(landCol, vec3(0.86, 0.9, 0.94), snow * 0.55);

  vec3 col = mix(ocean, landCol, land);

  // کلاهک‌های یخی قطب‌ها
  float ice = smoothstep(0.76, 0.87, abs(p.y) + (detail - 0.5) * 0.12) * (1.0 - 0.4 * uProgress);
  col = mix(col, vec3(0.82, 0.9, 0.97), ice);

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
  float hBump = cont * 0.9 + detail * 0.1;
  float dhdx = dFdx(hBump);
  float dhdy = dFdy(hBump);
  vec3 R1 = cross(dpdy, N0);
  vec3 R2 = cross(N0, dpdx);
  float det = dot(dpdx, R1);
  vec3 grad = sign(det) * (dhdx * R1 + dhdy * R2);
  float bumpAmt = mix(0.05, 0.9, land) * (1.0 - ice * 0.6);
  vec3 N = normalize(abs(det) * N0 - bumpAmt * grad);
  if (dot(N, V) < 0.05) N = normalize(N + V * 0.4);

  float diff = max(dot(N, L), 0.0);

  vec3 lit = col * (0.07 + diff * 1.35 * (0.35 + 0.65 * day));
  lit += col * vec3(0.025, 0.035, 0.07) * night;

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
  float cityRamp = smoothstep(0.3, 0.82, uProgress);
  float flicker = 0.82 + 0.18 * sin(uTime * 1.7 + citySeed * 40.0);
  lit += vec3(1.0, 0.72, 0.36) * cityMask * night * cityRamp * flicker * 1.15;
  lit += vec3(1.0, 0.55, 0.22) * smoothstep(0.72, 0.8, citySeed) * land * night * cityRamp * 0.5;

  // هالهٔ داخلی جو روی لبهٔ سیاره
  float rim = pow(1.0 - max(dot(N0, V), 0.0), 3.4);
  lit += atmoCol * rim * (0.25 + 0.75 * day) * (0.35 + 0.75 * uProgress);

  lit *= mix(0.9, 1.1, uProgress);

  gl_FragColor = vec4(lit, 1.0);
}
`;

const CLOUD_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 p = normalize(vObj);
  vec3 cp = p * 3.1 + vec3(uTime * 0.008, 0.0, uTime * 0.003);
  float cl = fbm3(cp);
  float cover = mix(0.32, 0.86, uProgress);
  float mask = smoothstep(0.53, 0.71, cl) * cover;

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
  vec3 col = mix(vec3(0.2, 0.48, 1.0), vec3(0.32, 0.86, 0.96), uProgress);
  col = mix(col, vec3(0.62, 0.55, 1.0), smoothstep(0.72, 1.0, uProgress) * 0.5);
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

export default function Planet({ evolution, variant = 'home' }: PlanetProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const evoRef = useRef(clamp01(evolution));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    evoRef.current = clamp01(evolution);
  }, [evolution]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.className = 'planet-canvas';
    canvas.style.touchAction = 'none';
    host.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
    camera.position.set(0, 0.1, variant === 'explorer' ? 3.25 : 5.4);

    const sun = new THREE.Vector3(-0.62, 0.42, 0.85).normalize();
    const uTime = { value: 0 };
    const uProgress = { value: clamp01(evoRef.current) };
    const uSun = { value: sun };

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

    const STAR_COUNT = variant === 'explorer' ? 1100 : 750;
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
    const DUST_COUNT = 280;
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

    const segW = variant === 'explorer' ? 112 : 84;
    const segH = variant === 'explorer' ? 80 : 60;

    // سطح سیاره
    const surfaceGeo = new THREE.SphereGeometry(1, segW, segH);
    const surfaceMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun },
      vertexShader: PLANET_VERTEX,
      fragmentShader: SURFACE_FRAGMENT,
    });
    const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
    world.add(surface);

    // لایهٔ ابر جدا و متحرک
    const cloudGeo = new THREE.SphereGeometry(1.014, segW, segH);
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun },
      vertexShader: PLANET_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const clouds = new THREE.Mesh(cloudGeo, cloudMat);
    clouds.renderOrder = 1;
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
    scene.add(atmosphere);

    /* ---------- کنترل‌ها ---------- */

    let controls: OrbitControls | null = null;
    if (variant === 'explorer') {
      controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.enablePan = false;
      controls.rotateSpeed = 0.75;
      controls.zoomSpeed = 0.8;
      controls.minDistance = 2.2;
      controls.maxDistance = 12;
      controls.target.set(0, 0, 0);
    }

    // کنترل لمسی خانه: کشیدن برای چرخش، دو انگشت برای بزرگ‌نمایی، چرخ ماوس برای زوم
    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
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
      if (variant !== 'home') return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        // بعضی مرورگرها اجازه نمی‌دهند؛ بدون آن هم کار می‌کند
      }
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
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (variant !== 'home') return;
      if (!pointers.has(ev.pointerId)) return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 1 && dragging) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        lastX = ev.clientX;
        lastY = ev.clientY;
        yaw += dx * 0.006;
        pitch = clamp(pitch + dy * 0.004, -0.55, 0.55);
        velYaw = dx * 0.006;
        velPitch = dy * 0.004;
      } else if (pointers.size === 2) {
        zoomTarget = clamp((pinchStartZoom * pinchStartDist) / pointerDist(), 0.64, 1.18);
      }
      lastInteraction = clock.elapsedTime;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (variant !== 'home') return;
      pointers.delete(ev.pointerId);
      if (pointers.size === 0) {
        dragging = false;
      } else if (pointers.size === 1) {
        const rest = [...pointers.values()][0];
        lastX = rest.x;
        lastY = rest.y;
        dragging = true;
        velYaw = 0;
        velPitch = 0;
      }
      lastInteraction = clock.elapsedTime;
    };

    const onWheel = (ev: WheelEvent) => {
      if (variant !== 'home') return;
      ev.preventDefault();
      zoomTarget = clamp(zoomTarget * Math.exp(ev.deltaY * 0.001), 0.64, 1.18);
      lastInteraction = clock.elapsedTime;
    };

    if (variant === 'home') {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
    }

    /* ---------- اندازه ---------- */

    let baseDist = 5.4;
    let firstResize = true;
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.3);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (variant === 'home') {
        baseDist = 5.4 + Math.max(0, 1.05 - camera.aspect) * 2.2;
        camera.position.z = baseDist * zoomCurrent;
      } else {
        // سیاره باید کامل در قاب جا شود؛ در حالت عمودی دوربین عقب‌تر می‌رود
        const fit = 1.35 / (Math.tan(THREE.MathUtils.degToRad(18)) * Math.min(1, camera.aspect));
        const fitDist = Math.max(4.1, fit);
        if (controls) controls.maxDistance = fitDist * 2.2;
        if (firstResize || camera.position.length() < fitDist * 0.99) {
          camera.position.set(0, 0.12, fitDist);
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

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = reduceMotion ? 0.3 : 1;

    const clock = new THREE.Clock();
    let elapsed = 0;
    let evo = clamp01(evoRef.current);
    let raf = 0;

    const glowLow = new THREE.Color(0.16, 0.38, 0.95);
    const glowMid = new THREE.Color(0.25, 0.72, 1.0);
    const glowHigh = new THREE.Color(0.55, 0.5, 1.0);
    const glowColor = new THREE.Color();

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt * motion;

      const target = clamp01(evoRef.current);
      evo += (target - evo) * Math.min(1, dt * 1.4);
      uTime.value = elapsed;
      uProgress.value = evo;

      // چرخش آرام سطح و ابر‌ها با سرعت‌های متفاوت
      surface.rotation.y += dt * 0.02 * motion;
      clouds.rotation.y += dt * 0.055 * motion;
      dust.rotation.y -= dt * 0.045 * motion;
      dust.rotation.x = Math.sin(elapsed * 0.15) * 0.12;
      stars.rotation.y = elapsed * 0.004;

      if (variant === 'home') {
        // inertia + بازگشت نرم به چرخش خودکار وقتی دست نمی‌زنی
        if (!dragging && pointers.size === 0) {
          yaw += velYaw;
          pitch = clamp(pitch + velPitch, -0.55, 0.55);
          velYaw *= 0.93;
          velPitch *= 0.93;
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
        world.rotation.y += dt * 0.06 * motion;
        if (controls) controls.update();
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

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      if (variant === 'home') {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
      }
      controls?.dispose();
      scene.clear();
      surfaceGeo.dispose();
      surfaceMat.dispose();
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
  }, [variant]);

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
