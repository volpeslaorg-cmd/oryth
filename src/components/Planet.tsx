import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface PlanetProps {
  /** پیشرفت کلی سیاره از ۰ تا ۱ (روی ظاهر سیاره اثر می‌گذارد). */
  evolution: number;
  /** خانه: کوچک و آرام با چرخش سریع؛ کاوش: بزرگ با کنترل چرخش. */
  variant?: 'home' | 'explorer';
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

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

const PLANET_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSun;
varying vec3 vObj;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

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

void main() {
  vec3 p = normalize(vObj);
  float cont = fbm4(p * 2.05 + vec3(1.7, 4.2, 8.1));
  float detail = fbm3(p * 5.2 + vec3(7.0, 2.0, 5.0));
  float h = cont * 0.84 + detail * 0.16;

  float land = smoothstep(0.5, 0.57, h);

  // اقیانوس‌ها: از آبی تیره تا فیروزه‌ای با پیشرفت سیاره
  float deep = smoothstep(0.2, 0.55, h);
  vec3 ocean = mix(vec3(0.006, 0.03, 0.11), vec3(0.015, 0.12, 0.4), deep);
  ocean = mix(ocean, vec3(0.04, 0.38, 0.52), uProgress * 0.5 * deep);

  // خشکی‌ها: از سنگ بی‌جان تا جنگل‌های سبز
  vec3 barren = mix(vec3(0.22, 0.19, 0.18), vec3(0.36, 0.29, 0.24), detail);
  vec3 moss = mix(vec3(0.08, 0.2, 0.16), vec3(0.14, 0.38, 0.22), detail);
  vec3 lush = mix(vec3(0.1, 0.42, 0.2), vec3(0.32, 0.56, 0.24), detail * 1.4);
  vec3 landCol = mix(barren, moss, smoothstep(0.05, 0.5, uProgress));
  landCol = mix(landCol, lush, smoothstep(0.4, 0.9, uProgress));
  float band = smoothstep(0.12, 0.3, abs(p.y)) * (1.0 - smoothstep(0.45, 0.62, abs(p.y)));
  landCol = mix(landCol, vec3(0.5, 0.4, 0.26), band * 0.24 * uProgress);

  vec3 col = mix(ocean, landCol, land);

  // کلاهک‌های یخی قطب‌ها
  float ice = smoothstep(0.76, 0.87, abs(p.y) + (detail - 0.5) * 0.12) * (1.0 - 0.4 * uProgress);
  col = mix(col, vec3(0.82, 0.9, 0.97), ice);

  // ابرها
  vec3 cp = p * 3.1 + vec3(uTime * 0.012, 0.0, uTime * 0.005);
  float cl = fbm3(cp);
  float clouds = smoothstep(0.55, 0.72, cl);
  clouds *= mix(0.3, 0.85, uProgress);

  // نور خورشید
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSun);
  float ndl = dot(N, L);
  float diff = max(ndl, 0.0);
  float day = smoothstep(-0.12, 0.35, ndl);

  vec3 lit = col * (0.12 + diff * 1.2);
  lit = mix(lit, vec3(0.86, 0.92, 1.0) * (0.16 + diff * 1.05), clouds * 0.72);

  // چراغ‌های تمدن در سمت شب (فقط در مراحل بالاتر)
  float night = 1.0 - day;
  float city = step(0.82, noise(p * 22.0)) * land * night * smoothstep(0.42, 0.72, uProgress);
  lit += vec3(1.0, 0.72, 0.36) * city * 0.8;

  // بازتاب روی آب
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 46.0) * (1.0 - land) * (1.0 - clouds) * 0.55;
  lit += vec3(0.62, 0.84, 1.0) * spec;

  // هالهٔ اتمسفر
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.1);
  vec3 atmo = mix(vec3(0.2, 0.46, 0.95), vec3(0.32, 0.84, 0.95), uProgress);
  lit += atmo * fres * (0.32 + 0.78 * uProgress) * (0.3 + 0.7 * day);

  lit *= mix(0.82, 1.08, uProgress);

  gl_FragColor = vec4(lit, 1.0);
}
`;

const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.5 + aPhase) + aPhase * 12.0);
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
    if (variant === 'explorer') canvas.style.touchAction = 'none';
    host.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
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
      uniforms: { uTime, uPixelRatio: { value: 1 }, uScale: { value: 20 } },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // غبار ریز فضایی نزدیک سیاره
    const DUST_COUNT = 260;
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustCol = new Float32Array(DUST_COUNT * 3);
    const dustSize = new Float32Array(DUST_COUNT);
    const dustPhase = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 1.55 + Math.pow(Math.random(), 0.8) * 1.6;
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
      uniforms: { uTime, uPixelRatio: starMat.uniforms.uPixelRatio, uScale: { value: 7 } },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    /* ---------- سیاره ---------- */

    const world = new THREE.Group();
    scene.add(world);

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
    world.add(glow);

    const planetGeo = new THREE.SphereGeometry(1, variant === 'explorer' ? 112 : 80, variant === 'explorer' ? 80 : 56);
    const planetMat = new THREE.ShaderMaterial({
      uniforms: { uTime, uProgress, uSun },
      vertexShader: PLANET_VERTEX,
      fragmentShader: PLANET_FRAGMENT,
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planet.rotation.z = 0.18;
    world.add(planet);

    /* ---------- کنترل‌ها و اندازه ---------- */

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

    let firstResize = true;
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, variant === 'explorer' ? 1.75 : 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (variant === 'home') {
        camera.position.z = 5.4 + Math.max(0, 1.05 - camera.aspect) * 2.2;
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

    // چرخش آرام با اشاره‌گر در خانه
    const pointer = { x: 0, y: 0 };
    let tiltX = 0;
    let tiltY = 0;
    const onPointerMove = (ev: PointerEvent) => {
      if (variant !== 'home') return;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', onPointerLeave);

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = reduceMotion ? 0.3 : 1;

    const clock = new THREE.Clock();
    let elapsed = 0;
    let evo = clamp01(evoRef.current);
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt * motion;

      const target = clamp01(evoRef.current);
      evo += (target - evo) * Math.min(1, dt * 1.6);
      uTime.value = elapsed;
      uProgress.value = evo;

      // چرخش سریع‌تر و روان سیاره
      planet.rotation.y += dt * (variant === 'home' ? 0.24 : 0.16) * motion;
      dust.rotation.y -= dt * 0.05 * motion;
      dust.rotation.x = Math.sin(elapsed * 0.15) * 0.12;
      stars.rotation.y = elapsed * 0.004;

      glowMat.opacity = 0.14 + 0.26 * evo;
      glowMat.color.setRGB(0.2 + 0.1 * evo, 0.42 + 0.25 * evo, 0.95);

      if (variant === 'home') {
        tiltX += (pointer.y * 0.18 - tiltX) * Math.min(1, dt * 2.6);
        tiltY += (pointer.x * 0.26 - tiltY) * Math.min(1, dt * 2.6);
        world.rotation.x = tiltX;
        world.rotation.z = tiltY * 0.5;
      } else if (controls) {
        controls.update();
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      controls?.dispose();
      scene.clear();
      planetGeo.dispose();
      planetMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      glowTex.dispose();
      glowMat.dispose();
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
